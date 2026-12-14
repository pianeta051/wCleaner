import { beforeEach, describe, expect, it, vi } from "vitest";
import { GetItemCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import request from "supertest";
import {
  NOW,
  T0,
  TABLE,
  app,
  asAnonymous,
  asUser,
  customerItem,
  dynamo,
  resetMocks,
  seed,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

const noteItem = (id: string, title: string) => ({
  M: {
    id: { S: id },
    title: { S: title },
    content: { S: `${title} content` },
    author: { S: "Uma User" },
    timestamp: { N: String(T0) },
    isFavourite: { BOOL: true },
    updatedAt: { N: String(T0) },
    updatedBy: { S: "Uma User" },
  },
});

const PROFILE_KEY = { PK: { S: "customer_c1" }, SK: { S: "profile" } };

describe("POST /customers/:customerId/note", () => {
  it("appends the note authored by the caller", async () => {
    seed(customerItem());
    const res = await request(app)
      .post("/customers/c1/note")
      .send({ title: "Gate", content: "Code 1234" });
    expect(res.status).toBe(200);
    const id = res.body.note.id;
    expect(res.body).toEqual({
      note: {
        id: expect.any(String),
        title: "Gate",
        content: "Code 1234",
        author: "Ada Admin",
        timestamp: NOW,
        isFavourite: false,
        updatedAt: NOW,
        updatedBy: "Ada Admin",
        customerId: "c1",
      },
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: PROFILE_KEY,
      UpdateExpression:
        "SET notes = list_append(if_not_exists(notes, :empty_list), :new_note)",
      ExpressionAttributeValues: {
        ":empty_list": { L: [] },
        ":new_note": {
          L: [
            {
              M: {
                id: { S: id },
                title: { S: "Gate" },
                content: { S: "Code 1234" },
                author: { S: "Ada Admin" },
                timestamp: { N: String(NOW) },
                isFavourite: { BOOL: false },
                updatedAt: { N: String(NOW) },
                updatedBy: { S: "Ada Admin" },
              },
            },
          ],
        },
      },
      ReturnValues: "UPDATED_NEW",
    });
  });

  it("400s without title or content", async () => {
    const noTitle = await request(app)
      .post("/customers/c1/note")
      .send({ content: "x" });
    expect(noTitle.status).toBe(400);
    expect(noTitle.body).toEqual({ error: "Title cannot be empty" });
    const noContent = await request(app)
      .post("/customers/c1/note")
      .send({ title: "x" });
    expect(noContent.status).toBe(400);
    expect(noContent.body).toEqual({ error: "Content cannot be empty" });
  });

  it("404s for an unknown customer", async () => {
    const res = await request(app)
      .post("/customers/c1/note")
      .send({ title: "a", content: "b" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "The customer does not exist" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .post("/customers/c1/note")
      .send({ title: "a", content: "b" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /customers/:customerId/note/:noteId", () => {
  it("replaces the note at its index, keeping author and timestamp", async () => {
    seed(
      customerItem(
        {},
        { notes: { L: [noteItem("n0", "First"), noteItem("n1", "Second")] } }
      )
    );
    const res = await request(app)
      .put("/customers/c1/note/n1")
      .send({ title: "New", content: "new", isFavourite: false });
    expect(res.status).toBe(200);
    // Current behaviour: updatedBy is missing from the response (it is set from note.author, which is undefined).
    expect(res.body).toEqual({
      note: {
        id: "n1",
        title: "New",
        content: "new",
        author: "Uma User",
        timestamp: T0,
        isFavourite: false,
        updatedAt: NOW,
        customerId: "c1",
      },
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: PROFILE_KEY,
      UpdateExpression: "SET notes[1] = :new_note",
      ExpressionAttributeValues: {
        ":new_note": {
          M: {
            id: { S: "n1" },
            title: { S: "New" },
            content: { S: "new" },
            author: { S: "Uma User" },
            timestamp: { N: String(T0) },
            isFavourite: { BOOL: false },
            updatedAt: { N: String(NOW) },
            updatedBy: { S: "Ada Admin" },
          },
        },
      },
      ReturnValues: "UPDATED_NEW",
    });
  });

  it("404s for an unknown note", async () => {
    seed(customerItem({}, { notes: { L: [noteItem("n0", "First")] } }));
    const res = await request(app)
      .put("/customers/c1/note/n9")
      .send({ title: "a", content: "b" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "The note does not exist" });
  });

  it("400s without title or content", async () => {
    const res = await request(app)
      .put("/customers/c1/note/n1")
      .send({ title: "a" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Content cannot be empty" });
  });

  it("404s for an unknown customer", async () => {
    const res = await request(app)
      .put("/customers/c1/note/n1")
      .send({ title: "a", content: "b" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "The customer does not exist" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/customers/c1/note/n1")
      .send({ title: "a", content: "b" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("DELETE /customers/:customerId/note/:noteId", () => {
  it("removes the note at its index", async () => {
    seed(
      customerItem(
        {},
        { notes: { L: [noteItem("n0", "First"), noteItem("n1", "Second")] } }
      )
    );
    const res = await request(app).delete("/customers/c1/note/n1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Note Deleted" });
    expect(dynamo.commandCalls(GetItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: PROFILE_KEY,
      ProjectionExpression: "notes",
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: PROFILE_KEY,
      UpdateExpression: "REMOVE notes[1]",
    });
  });

  it("404s for an unknown note", async () => {
    seed(customerItem());
    const res = await request(app).delete("/customers/c1/note/n1");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "NOTE_NOT_FOUND" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).delete("/customers/c1/note/n1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).delete("/customers/c1/note/n1");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});
