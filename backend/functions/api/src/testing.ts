// Shared setup for the api tests: env, AWS SDK mocks, caller claims and raw DynamoDB item builders.
// No vitest import: this file is typechecked in CI where vitest isn't installed.
import { mockClient } from "aws-sdk-client-mock";
import {
  BatchGetItemCommand,
  DeleteItemCommand,
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteItemsCommand,
  UpdateItemCommand,
  type KeysAndAttributes,
} from "@aws-sdk/client-dynamodb";
import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
  UserNotFoundException,
} from "@aws-sdk/client-cognito-identity-provider";
import type { Claims } from "../../shared/caller";
import { createApp } from "./app";
import { batchGetRetry } from "./db/batch";
import type { Item } from "./types";

process.env.TZ = "UTC";
process.env.TABLE_NAME = "table";
process.env.USER_POOL_ID = "eu-west-2_pool";

export const TABLE = "table";
export const NOW = Date.UTC(2026, 2, 1, 12, 0); // 2026-03-01 12:00
export const T0 = Date.UTC(2026, 0, 15, 9, 0); // 2026-01-15 09:00
export const HOUR = 3600000;

export const dynamo = mockClient(DynamoDBClient);
export const cognito = mockClient(CognitoIdentityProviderClient);

let claims: Claims | undefined;
export const app = createApp(() => claims);

export const asAdmin = () => {
  claims = { sub: "admin-sub", "cognito:groups": "[Admin]" };
};
export const asUser = (sub = "user-sub") => {
  claims = { sub };
};
export const asAnonymous = () => {
  claims = undefined;
};

export const USERS: Record<
  string,
  { name: string; email: string; color: string }
> = {
  "admin-sub": { name: "Ada Admin", email: "ada@x.com", color: "#111111" },
  "user-sub": { name: "Uma User", email: "uma@x.com", color: "#222222" },
  "other-sub": { name: "Otto Other", email: "otto@x.com", color: "#333333" },
};
export const userInfo = (sub: string) => ({ sub, ...USERS[sub] });

// GetItem/BatchGetItem answer from these items by PK+SK.
let table: Item[] = [];
export const seed = (...items: Item[]) => {
  table.push(...items);
};
const find = (key: Item | undefined) =>
  table.find((i) => i.PK.S === key?.PK?.S && i.SK.S === key?.SK?.S);

// Call from each test file's beforeEach, with the clock faked at NOW.
export const resetMocks = () => {
  table = [];
  dynamo.reset();
  cognito.reset();
  batchGetRetry.delayMs = 0;
  dynamo.on(GetItemCommand).callsFake(({ Key }) => ({ Item: find(Key) }));
  dynamo.on(BatchGetItemCommand).callsFake(({ RequestItems }) => ({
    Responses: Object.fromEntries(
      Object.entries(RequestItems as Record<string, KeysAndAttributes>).map(
        ([name, { Keys }]) => [name, (Keys ?? []).map(find).filter(Boolean)]
      )
    ),
  }));
  dynamo.on(QueryCommand).resolves({ Items: [] });
  dynamo.on(ScanCommand).resolves({ Items: [] });
  dynamo.on(PutItemCommand).resolves({});
  dynamo.on(UpdateItemCommand).resolves({});
  dynamo.on(DeleteItemCommand).resolves({});
  dynamo.on(TransactWriteItemsCommand).resolves({});
  cognito.on(AdminGetUserCommand).callsFake(({ Username }) => {
    const user = USERS[Username];
    if (!user) {
      throw new UserNotFoundException({
        message: "User does not exist.",
        $metadata: {},
      });
    }
    return {
      Username,
      UserAttributes: [
        { Name: "sub", Value: Username },
        { Name: "email_verified", Value: "true" },
        { Name: "name", Value: user.name },
        { Name: "email", Value: user.email },
        { Name: "custom:color", Value: user.color },
      ],
    };
  });
  asAdmin();
};

export const encode = (key: Item) =>
  Buffer.from(JSON.stringify(key), "utf8").toString("base64");

export const customerItem = (
  {
    id = "c1",
    name = "Jane Doe",
    slug = "jane",
    email = "jane@x.com",
    status = "active",
  }: {
    id?: string;
    name?: string;
    slug?: string;
    email?: string;
    status?: string;
  } = {},
  extra: Item = {}
): Item => ({
  PK: { S: `customer_${id}` },
  SK: { S: "profile" },
  name: { S: name },
  name_lowercase: { S: name.toLowerCase() },
  address: { S: "1 High St" },
  postcode: { S: "SW1A 1AA" },
  outcode: { S: "SW1A" },
  mainTelephone: { S: "07000 000000" },
  email: { S: email },
  slug: { S: slug },
  status: { S: status },
  ...extra,
});

// The JSON the API returns for customerItem() with the same arguments.
export const customerJson = ({
  id = "c1",
  name = "Jane Doe",
  slug = "jane",
  email = "jane@x.com",
} = {}) => ({
  id,
  name,
  address: "1 High St",
  postcode: "SW1A 1AA",
  mainTelephone: "07000 000000",
  email,
  slug,
  fileUrls: [],
  notes: [],
});

export const addressItem = (
  { customerId = "c1", id = "a1", name = "Home" } = {},
  extra: Item = {}
): Item => ({
  PK: { S: `customer_${customerId}` },
  SK: { S: `address_${id}` },
  name: { S: name },
  address: { S: "2 Low Rd" },
  postcode: { S: "E1 6AN" },
  outcode: { S: "E1" },
  status: { S: "active" },
  ...extra,
});

export const addressJson = ({
  customerId = "c1",
  id = "a1",
  name = "Home",
} = {}) => ({
  id,
  name,
  address: "2 Low Rd",
  postcode: "E1 6AN",
  customerId,
});

export const jobItem = (
  {
    customerId = "c1",
    id = "j1",
    start = T0,
    price = 50,
    jobTypeId = "t1",
    addressId = "a1",
    assignedTo = "user-sub",
  }: {
    customerId?: string;
    id?: string;
    start?: number;
    price?: number;
    jobTypeId?: string;
    addressId?: string;
    assignedTo?: string;
  } = {},
  extra: Item = {}
): Item => ({
  PK: { S: `customer_${customerId}` },
  SK: { S: `job_${id}` },
  assigned_to: { S: assignedTo },
  start: { N: String(start) },
  end: { N: String(start + 2 * HOUR) },
  price: { N: String(price) },
  job_start_time_pk: { N: "1" },
  job_type_id: { S: jobTypeId },
  address_id: { S: addressId },
  status: { S: "pending" },
  payment_method: { S: "none" },
  ...extra,
});

export const jobTypeItem = ({
  id = "t1",
  name = "Regular",
  color = "#ff0000",
} = {}): Item => ({
  PK: { S: `job_type_${id}` },
  SK: { S: "definition" },
  name: { S: name },
  name_lowercase: { S: name.toLowerCase() },
  color: { S: color },
});
