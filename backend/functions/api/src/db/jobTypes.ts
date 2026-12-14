import {
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";
import { BadRequestError } from "../errors";
import type { Item, JobTypeInput } from "../types";
import { dynamoClient, tableName } from "./client";
import { JOB_TYPE_PK_PREFIX, JOB_TYPE_SK, jobTypePk } from "./keys";
import { readAll } from "./paginate";

export const addJobType = async (jobType: JobTypeInput) => {
  if (!jobType.name?.length) {
    throw new BadRequestError("NAME_CANNOT_BE_EMPTY");
  }
  if (!jobType.color?.length) {
    throw new BadRequestError("COLOR_CANNOT_BE_EMPTY");
  }
  const nameExisting = await queryJobTypeByName(jobType.name);
  if (nameExisting.length > 0) {
    throw new BadRequestError("NAME_ALREADY_EXISTS");
  }
  const colorExisting = await queryJobTypeByColor(jobType.color);

  if (colorExisting.length > 0) {
    throw new BadRequestError("COLOR_ALREADY_EXISTS");
  }

  const id = randomUUID();
  await dynamoClient.send(
    new PutItemCommand({
      TableName: tableName(),
      Item: {
        PK: { S: jobTypePk(id) },
        SK: { S: JOB_TYPE_SK },
        name: { S: jobType.name },
        name_lowercase: { S: jobType.name.toLowerCase() },
        color: { S: jobType.color },
      },
    })
  );
  return {
    ...jobType,
    id,
  };
};

const queryJobTypeByName = async (name: string): Promise<Item[]> => {
  const result = await dynamoClient.send(
    new QueryCommand({
      ExpressionAttributeNames: {
        "#N": "name_lowercase",
        "#PK": "PK",
        "#SK": "SK",
      },
      ExpressionAttributeValues: {
        ":name": { S: name.toLowerCase() },
        ":pk": { S: JOB_TYPE_PK_PREFIX },
        ":sk": { S: JOB_TYPE_SK },
      },
      KeyConditionExpression: "#N = :name",
      FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk",
      TableName: tableName(),
      IndexName: "job_type_name",
    })
  );

  return result.Items!;
};

const queryJobTypeByColor = async (color: string): Promise<Item[]> => {
  const result = await dynamoClient.send(
    new QueryCommand({
      ExpressionAttributeValues: {
        ":color": { S: color },
      },
      KeyConditionExpression: "color = :color",
      TableName: tableName(),
      IndexName: "job_type_color",
    })
  );

  return result.Items!;
};

export const getJobType = async (
  jobTypeId: string
): Promise<Item | undefined> => {
  const job = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: jobTypePk(jobTypeId) },
        SK: { S: JOB_TYPE_SK },
      },
    })
  );

  return job.Item;
};

export const getJobTypes = async (): Promise<{ items: Item[] }> => {
  const items = await readAll((page) =>
    dynamoClient.send(
      new ScanCommand({
        TableName: tableName(),
        ExpressionAttributeNames: {
          "#PK": "PK",
          "#SK": "SK",
        },
        ExpressionAttributeValues: {
          ":sk": { S: JOB_TYPE_SK },
          ":pk": { S: "job_type" },
        },
        FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk",
        ...page,
      })
    )
  );

  return { items };
};

export const editJobType = async (
  jobTypeId: string,
  updatedJobType: JobTypeInput
): Promise<JobTypeInput> => {
  if (!updatedJobType.name?.length) {
    throw new BadRequestError("NAME_CANNOT_BE_EMPTY");
  }
  if (!updatedJobType.color?.length) {
    throw new BadRequestError("COLOR_CANNOT_BE_EMPTY");
  }
  const nameExisting = await queryJobTypeByName(updatedJobType.name);
  if (nameExisting.length > 0) {
    if (nameExisting[0].PK.S !== jobTypePk(jobTypeId)) {
      throw new BadRequestError("NAME_ALREADY_EXISTS");
    }
  }

  const colorExisting = await queryJobTypeByColor(updatedJobType.color);
  if (colorExisting.length > 0) {
    if (colorExisting[0].PK.S !== jobTypePk(jobTypeId)) {
      throw new BadRequestError("COLOR_ALREADY_EXISTS");
    }
  }

  await dynamoClient.send(
    new UpdateItemCommand({
      ExpressionAttributeNames: {
        "#N": "name",
        "#C": "color",
      },
      ExpressionAttributeValues: {
        ":name": { S: updatedJobType.name },
        ":color": { S: updatedJobType.color },
      },
      Key: {
        PK: { S: jobTypePk(jobTypeId) },
        SK: { S: JOB_TYPE_SK },
      },
      TableName: tableName(),
      UpdateExpression: "SET #N = :name, #C = :color",
    })
  );

  return updatedJobType;
};

export const deleteJobType = async (jobTypeId: string): Promise<void> => {
  await dynamoClient.send(
    new DeleteItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: jobTypePk(jobTypeId) },
        SK: { S: JOB_TYPE_SK },
      },
    })
  );

  const jobItems = await readAll((page) =>
    dynamoClient.send(
      new QueryCommand({
        TableName: tableName(),
        ExpressionAttributeNames: {
          "#JTI": "job_type_id",
        },
        ExpressionAttributeValues: {
          ":job_type_id": { S: jobTypeId },
        },
        KeyConditionExpression: "#JTI = :job_type_id",
        IndexName: "job_type_id",
        ...page,
      })
    )
  );

  await Promise.all(
    jobItems.map((jobItem) =>
      dynamoClient.send(
        new UpdateItemCommand({
          ExpressionAttributeNames: {
            "#JTI": "job_type_id",
          },
          Key: {
            PK: { S: jobItem.PK.S! },
            SK: { S: jobItem.SK.S! },
          },
          TableName: tableName(),
          UpdateExpression: "REMOVE #JTI",
        })
      )
    )
  );
};
