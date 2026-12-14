import { GetItemCommand, QueryCommand } from "@aws-sdk/client-dynamodb";
import { BadRequestError } from "../errors";
import type { Item, NextInvoiceNumber } from "../types";
import { dynamoClient, tableName } from "./client";
import {
  FREE_SK_PREFIX,
  freeNumberSk,
  INVOICE_ALLOCATOR_CONFIG_SK,
  INVOICE_ALLOCATOR_PK,
} from "./keys";

const isInvoiceNumberInUse = async (rawNumber: number): Promise<boolean> => {
  const response = await dynamoClient.send(
    new QueryCommand({
      TableName: tableName(),
      IndexName: "invoice_number",
      KeyConditionExpression: "#JPIK = :sk AND invoice_number = :n",
      ExpressionAttributeNames: { "#JPIK": "job_invoice_pk" },
      ExpressionAttributeValues: {
        ":sk": { N: "1" },
        ":n": { N: String(rawNumber) },
      },
      Limit: 1,
    })
  );

  return (response.Items?.length ?? 0) > 0;
};

const takeSmallestFreeNumber = async (): Promise<{
  raw: number;
  freeSk: string | undefined;
} | null> => {
  const response = await dynamoClient.send(
    new QueryCommand({
      TableName: tableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: INVOICE_ALLOCATOR_PK },
        ":prefix": { S: FREE_SK_PREFIX },
      },
      Limit: 1,
      ScanIndexForward: true,
    })
  );

  const item = response.Items?.[0];
  if (!item) return null;

  return {
    raw: Number(item.invoice_number?.N ?? item.number?.N),
    freeSk: item.SK.S,
  };
};

const getConfiguredFirstInvoiceNumber = async (): Promise<number | null> => {
  const result = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: INVOICE_ALLOCATOR_PK },
        SK: { S: INVOICE_ALLOCATOR_CONFIG_SK },
      },
    })
  );

  const value = result.Item?.first_invoice_number?.N;

  if (value === undefined) {
    return null;
  }

  const firstInvoiceNumber = Number(value);

  return Number.isSafeInteger(firstInvoiceNumber) ? firstInvoiceNumber : null;
};

export const getNextInvoiceNumber = async (
  firstInvoiceNumber: unknown
): Promise<NextInvoiceNumber> => {
  const smallestFree = await takeSmallestFreeNumber();

  if (smallestFree) {
    return {
      raw: smallestFree.raw,
      freeSk: smallestFree.freeSk,
      shouldSaveFirstNumber: false,
    };
  }

  const result = await dynamoClient.send(
    new QueryCommand({
      TableName: tableName(),
      IndexName: "invoice_number",
      KeyConditionExpression: "#JPIK = :one",
      ExpressionAttributeNames: {
        "#JPIK": "job_invoice_pk",
      },
      ExpressionAttributeValues: {
        ":one": { N: "1" },
      },
      Limit: 1,
      ScanIndexForward: false,
    })
  );

  if (result.Items?.length) {
    return {
      raw: Number(result.Items[0].invoice_number.N) + 1,
      shouldSaveFirstNumber: false,
    };
  }

  const configuredFirstNumber = await getConfiguredFirstInvoiceNumber();

  if (configuredFirstNumber !== null) {
    return {
      raw: configuredFirstNumber,
      shouldSaveFirstNumber: false,
    };
  }

  if (
    firstInvoiceNumber === undefined ||
    firstInvoiceNumber === null ||
    firstInvoiceNumber === ""
  ) {
    throw new BadRequestError("FIRST_INVOICE_NUMBER_REQUIRED");
  }

  const parsedFirstInvoiceNumber = Number(firstInvoiceNumber);

  if (
    !Number.isSafeInteger(parsedFirstInvoiceNumber) ||
    parsedFirstInvoiceNumber < 1
  ) {
    throw new BadRequestError("INVALID_FIRST_INVOICE_NUMBER");
  }

  const numberAlreadyInUse = await isInvoiceNumberInUse(
    parsedFirstInvoiceNumber
  );

  if (numberAlreadyInUse) {
    throw new BadRequestError("INVOICE_NUMBER_IN_USE");
  }

  return {
    raw: parsedFirstInvoiceNumber,
    shouldSaveFirstNumber: true,
  };
};

export const makeFreeItemKey = (rawNumber: number): Item => ({
  PK: { S: INVOICE_ALLOCATOR_PK },
  SK: { S: freeNumberSk(rawNumber) },
});
