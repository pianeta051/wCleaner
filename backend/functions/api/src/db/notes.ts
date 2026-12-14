import { GetItemCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";
import { NotFoundError } from "../errors";
import { mapCustomer } from "../mappers";
import type { Item, NewNote, NoteChanges } from "../types";
import { dynamoClient, tableName } from "./client";
import { getCustomerById } from "./customers";
import { customerPk, PROFILE_SK } from "./keys";

export const addCustomerNote = async (customerId: string, note: NewNote) => {
  const customer = await getCustomerById(customerId);
  if (!customer) {
    throw new NotFoundError("CUSTOMER_NOT_FOUND");
  }

  if (!note.title || !note.content || !note.author || !note.timestamp) {
    throw new Error(
      "Invalid note: missing required fields. " + JSON.stringify({ note })
    );
  }

  const noteId = randomUUID();

  const dynamoNote: Item = {
    id: { S: noteId },
    title: { S: note.title },
    content: { S: note.content },
    author: { S: note.author },
    timestamp: { N: note.timestamp.toString() },
    isFavourite: { BOOL: note.isFavourite },
    updatedAt: { N: note.timestamp.toString() },
    updatedBy: { S: note.author },
  };

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: PROFILE_SK },
      },
      UpdateExpression:
        "SET notes = list_append(if_not_exists(notes, :empty_list), :new_note)",
      ExpressionAttributeValues: {
        ":empty_list": { L: [] },
        ":new_note": { L: [{ M: dynamoNote }] },
      },
      ReturnValues: "UPDATED_NEW",
    })
  );

  return {
    id: noteId,
    ...note,
    updatedAt: note.timestamp,
    updatedBy: note.author,
  };
};

export const editCustomerNote = async (
  customerId: string,
  noteId: string,
  note: NoteChanges
) => {
  const customerItem = await getCustomerById(customerId);
  if (!customerItem) {
    throw new NotFoundError("CUSTOMER_NOT_FOUND");
  }
  const customer = mapCustomer(customerItem);

  if (!customer.notes?.length) {
    throw new NotFoundError("NOTE_NOT_FOUND");
  }

  const index = customer.notes.findIndex((n) => n.id === noteId);

  if (index === -1) {
    throw new NotFoundError("NOTE_NOT_FOUND");
  }

  const existingNote = customer.notes[index];

  const dynamoNote: Item = {
    id: { S: noteId },
    title: { S: note.title },
    content: { S: note.content },
    author: { S: existingNote.author },
    timestamp: { N: existingNote.timestamp!.toString() },
    isFavourite: { BOOL: note.isFavourite },
    updatedAt: { N: Date.now().toString() },
    updatedBy: { S: note.updatedBy! },
  };

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: PROFILE_SK },
      },
      UpdateExpression: `SET notes[${index}] = :new_note`,
      ExpressionAttributeValues: {
        ":new_note": { M: dynamoNote },
      },
      ReturnValues: "UPDATED_NEW",
    })
  );

  // existingNote.id === noteId, so it supplies the leading id key.
  return {
    ...existingNote,
    ...note,
    updatedAt: Date.now(),
    updatedBy: note.author,
  };
};

export const deleteCustomerNote = async (
  customerId: string,
  noteId: string
): Promise<void> => {
  const key: Item = {
    PK: { S: customerPk(customerId) },
    SK: { S: PROFILE_SK },
  };

  const result = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: key,
      ProjectionExpression: "notes",
    })
  );

  if (!result.Item || !result.Item.notes || !result.Item.notes.L) {
    throw new NotFoundError("NOTE_NOT_FOUND");
  }

  const notes = result.Item.notes.L;

  const indexToRemove = notes.findIndex((n) => n.M?.id?.S === noteId);

  if (indexToRemove === -1) {
    throw new NotFoundError("NOTE_NOT_FOUND");
  }

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: key,
      UpdateExpression: `REMOVE notes[${indexToRemove}]`,
    })
  );
};
