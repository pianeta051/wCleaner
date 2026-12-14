import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type { Item } from "../types";

export const dynamoClient = new DynamoDBClient();

export const tableName = (): string => {
  const name = process.env.TABLE_NAME;
  if (!name) throw new Error("TABLE_NAME is not set");
  return name;
};

export const PAGE_SIZE = Number(process.env.PAGE_SIZE ?? 50);
export const CUSTOMER_JOB_PAGE_SIZE = 10;

export type Paginated = { items: Item[]; lastEvaluatedKey?: Item | null };
