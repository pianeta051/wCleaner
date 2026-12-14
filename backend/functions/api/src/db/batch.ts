import { BatchGetItemCommand } from "@aws-sdk/client-dynamodb";
import { mapCleaningAddress, mapCustomer } from "../mappers";
import type {
  CleaningAddress,
  Customer,
  CustomerAndAddressId,
  Item,
} from "../types";
import { dynamoClient, tableName } from "./client";
import { addressSk, customerPk, PROFILE_SK } from "./keys";

export const chunk = <T>(arr: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_v, i) =>
    arr.slice(i * size, i * size + size)
  );

const BATCH_GET_LIMIT = 100;

// Tests set delayMs to 0; the delay doubles after each attempt.
export const batchGetRetry = { attempts: 5, delayMs: 50 };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const keyId = (key: Item) => `${key.PK?.S}|${key.SK?.S}`;

const batchGetChunk = async (table: string, keys: Item[]) => {
  const items: Item[] = [];
  let pending = keys;

  for (let attempt = 0; pending.length; attempt++) {
    if (attempt === batchGetRetry.attempts) {
      throw new Error(`BatchGetItem left ${pending.length} keys unprocessed`);
    }
    if (attempt > 0) await sleep(batchGetRetry.delayMs * 2 ** (attempt - 1));
    const result = await dynamoClient.send(
      new BatchGetItemCommand({ RequestItems: { [table]: { Keys: pending } } })
    );
    items.push(...(result.Responses?.[table] ?? []));
    pending = result.UnprocessedKeys?.[table]?.Keys ?? [];
  }

  return items;
};

// Reads items by PK+SK in chunks of 100, retrying unprocessed keys; order is not preserved.
export const batchGet = async (keys: Item[]): Promise<Item[]> => {
  const unique = [...new Map(keys.map((key) => [keyId(key), key])).values()];
  const table = tableName();
  const chunks = await Promise.all(
    chunk(unique, BATCH_GET_LIMIT).map((keysChunk) =>
      batchGetChunk(table, keysChunk)
    )
  );
  return chunks.flat();
};

export const customerProfileKey = (customerId: string): Item => ({
  PK: { S: customerPk(customerId) },
  SK: { S: PROFILE_SK },
});

export const batchGetCustomersByIds = async (
  customerIds: string[]
): Promise<Record<string, Customer>> => {
  const items = await batchGet(customerIds.map(customerProfileKey));
  return Object.fromEntries(
    items.map(mapCustomer).map((customer) => [customer.id, customer])
  );
};

export const batchGetAddresses = async (
  customerAndAddressId: CustomerAndAddressId[]
): Promise<Record<string, CleaningAddress>> => {
  const items = await batchGet(
    customerAndAddressId.map(({ customerId, addressId }) => ({
      PK: { S: customerPk(customerId) },
      SK: { S: addressSk(addressId) },
    }))
  );
  return Object.fromEntries(
    items
      .map(mapCleaningAddress)
      .map((address) => [`${address.customerId}_${address.id}`, address])
  );
};

export type CustomerAndAddressRef = { customerId?: string; addressId?: string };

export const toCustomerAndAddressIds = (
  entries: CustomerAndAddressRef[]
): CustomerAndAddressId[] =>
  Array.from(new Set(entries.map((e) => `${e.customerId}_${e.addressId}`))).map(
    (concatenated) => {
      const [customerId, addressId] = concatenated.split("_");
      return { customerId, addressId };
    }
  );
