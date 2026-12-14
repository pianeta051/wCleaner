import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BatchGetItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
  type QueryCommandInput,
} from "@aws-sdk/client-dynamodb";
import request from "supertest";
import { batchGetRetry } from "./db/batch";
import {
  NOW,
  TABLE,
  addressItem,
  addressJson,
  app,
  asAnonymous,
  asUser,
  customerItem,
  dynamo,
  jobItem,
  resetMocks,
  seed,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

describe("POST /customers/:customerId/address", () => {
  const body = { name: "Office", address: "5 Work St", postcode: "EC1A 1BB" };

  it("creates the address", async () => {
    const res = await request(app).post("/customers/c1/address").send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customerAddress: { id: expect.any(String), ...body, customerId: "c1" },
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      ExpressionAttributeNames: { "#PK": "PK", "#SK": "SK", "#N": "name" },
      ExpressionAttributeValues: {
        ":pk": { S: "customer_c1" },
        ":sk": { S: "address" },
        ":n": { S: "Office" },
      },
      KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :sk)",
      FilterExpression: "#N = :n",
    });
    expect(dynamo.commandCalls(ScanCommand)).toHaveLength(0);
    expect(dynamo.commandCalls(PutItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: "customer_c1" },
        SK: { S: `address_${res.body.customerAddress.id}` },
        name: { S: "Office" },
        address: { S: "5 Work St" },
        postcode: { S: "EC1A 1BB" },
        outcode: { S: "EC1A" },
        status: { S: "active" },
      },
    });
  });

  it.each([
    ["name", "Name cannot be empty"],
    ["address", "Address cannot be empty"],
    ["postcode", "postcode cannot be empty"],
  ])("400s without %s", async (field, error) => {
    const res = await request(app)
      .post("/customers/c1/address")
      .send({ ...body, [field]: "" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error });
  });

  it("409s on a duplicated name", async () => {
    dynamo
      .on(QueryCommand)
      .resolves({ Items: [addressItem({ name: "Office" })] });
    const res = await request(app).post("/customers/c1/address").send(body);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "DUPLICATED_ADDRESS_NAME" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).post("/customers/c1/address").send(body);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("DELETE /customers/:customerId/address/:addressId", () => {
  const isFutureJobs = (input: QueryCommandInput) =>
    input.ExpressionAttributeValues?.[":sk"]?.S === "job_";
  const mockQueries = (addresses: number, futureJobs: number) =>
    dynamo.on(QueryCommand).callsFake((input) =>
      isFutureJobs(input)
        ? { Items: Array.from({ length: futureJobs }, () => jobItem()) }
        : {
            Items: Array.from({ length: addresses }, (_v, i) =>
              addressItem({ id: `a${i + 1}`, name: `A${i + 1}` })
            ),
          }
    );

  it("soft-deletes the address", async () => {
    mockQueries(2, 0);
    const res = await request(app).delete("/customers/c1/address/a1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Address deleted" });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      ExpressionAttributeNames: { "#A": "address", "#S": "status" },
      UpdateExpression: "SET #S = :status REMOVE #A",
      ExpressionAttributeValues: { ":status": { S: "deleted" } },
    });
  });

  it("400s for the last address", async () => {
    mockQueries(1, 0);
    const res = await request(app).delete("/customers/c1/address/a1");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "The last address cannot be deleted" });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });

  it("400s when the address has future jobs", async () => {
    mockQueries(2, 1);
    const res = await request(app).delete("/customers/c1/address/a1");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "This address has pending jobs" });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
    const futureJobs = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input)
      .find(isFutureJobs);
    expect(futureJobs).toEqual({
      TableName: TABLE,
      ExpressionAttributeNames: { "#PK": "PK", "#SK": "SK", "#S": "start" },
      ExpressionAttributeValues: {
        ":pk": { S: "customer_c1" },
        ":sk": { S: "job_" },
        ":current_timestamp": { N: String(NOW) },
      },
      KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :sk)",
      FilterExpression: "#S > :current_timestamp",
    });
  });

  it("ignores future jobs at the customer's other addresses", async () => {
    mockQueries(2, 1);
    const res = await request(app).delete("/customers/c1/address/a2");
    expect(res.status).toBe(200);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).delete("/customers/c1/address/a1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("GET /customers/:customerId/addresses", () => {
  it("returns every page of active addresses", async () => {
    const K1 = { PK: { S: "customer_c1" }, SK: { S: "address_a1" } };
    dynamo.on(QueryCommand).callsFake((input) =>
      input.ExclusiveStartKey
        ? { Items: [addressItem({ id: "a2", name: "Work" })] }
        : {
            Items: [
              addressItem(
                {},
                {
                  frequency_value: { N: "2" },
                  frequency_unit: { S: "weeks" },
                  due_date: { N: String(Date.UTC(2026, 2, 3, 9)) },
                }
              ),
            ],
            LastEvaluatedKey: K1,
          }
    );
    const res = await request(app).get("/customers/c1/addresses");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      addresses: [
        {
          ...addressJson(),
          frequency: { value: 2, unit: "weeks" },
          dueDate: "2026-03-03",
        },
        addressJson({ id: "a2", name: "Work" }),
      ],
    });
    const queries = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input);
    expect(dynamo.commandCalls(ScanCommand)).toHaveLength(0);
    expect(queries[0]).toEqual({
      TableName: TABLE,
      ExpressionAttributeNames: { "#PK": "PK", "#SK": "SK", "#S": "status" },
      KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :sk)",
      FilterExpression: "#S = :status",
      ExpressionAttributeValues: {
        ":pk": { S: "customer_c1" },
        ":sk": { S: "address_" },
        ":status": { S: "active" },
      },
    });
    expect(queries[1].ExclusiveStartKey).toEqual(K1);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/customers/c1/addresses");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("GET /addresses/due", () => {
  const due = (days: number) => Date.UTC(2026, 2, 1 + days, 23, 59, 59, 999);

  it("returns addresses due within the given days with their customer", async () => {
    seed(customerItem());
    dynamo.on(QueryCommand).resolves({
      Items: [
        addressItem({}, { due_date: { N: String(Date.UTC(2026, 2, 2)) } }),
        addressItem(
          { customerId: "c2" },
          { due_date: { N: String(Date.UTC(2026, 2, 3)) } }
        ),
      ],
    });
    const res = await request(app).get("/addresses/due?days=3");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      addresses: [
        {
          ...addressJson(),
          dueDate: "2026-03-02",
          customerName: "Jane Doe",
          customerSlug: "jane",
        },
        { ...addressJson({ customerId: "c2" }), dueDate: "2026-03-03" },
      ],
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "address_due_date",
      ScanIndexForward: true,
      ExpressionAttributeNames: {
        "#DDPK": "due_date_pk",
        "#DD": "due_date",
        "#ST": "status",
      },
      ExpressionAttributeValues: {
        ":aggregator": { N: "1" },
        ":active": { S: "active" },
        ":end": { N: String(due(3)) },
      },
      FilterExpression: "#ST = :active",
      KeyConditionExpression: "#DDPK = :aggregator AND #DD <= :end",
    });
    expect(dynamo.commandCalls(BatchGetItemCommand)[0].args[0].input).toEqual({
      RequestItems: {
        [TABLE]: {
          Keys: [
            { PK: { S: "customer_c1" }, SK: { S: "profile" } },
            { PK: { S: "customer_c2" }, SK: { S: "profile" } },
          ],
        },
      },
    });
  });

  it("defaults to 7 days and skips the batch get when nothing is due", async () => {
    const res = await request(app).get("/addresses/due");
    expect(res.body).toEqual({ addresses: [] });
    expect(
      dynamo.commandCalls(QueryCommand)[0].args[0].input
        .ExpressionAttributeValues?.[":end"]
    ).toEqual({ N: String(due(7)) });
    expect(dynamo.commandCalls(BatchGetItemCommand)).toHaveLength(0);
  });

  const dueAt = (customerId: string) =>
    addressItem({ customerId }, { due_date: { N: String(NOW) } });

  it("reads more than 100 customers in chunks of 100", async () => {
    const ids = Array.from({ length: 101 }, (_v, i) => `c${i}`);
    seed(...ids.map((id) => customerItem({ id, slug: id })));
    dynamo.on(QueryCommand).resolves({ Items: ids.map(dueAt) });

    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(200);
    expect(
      res.body.addresses.map((a: { customerSlug: string }) => a.customerSlug)
    ).toEqual(ids);
    expect(
      dynamo
        .commandCalls(BatchGetItemCommand)
        .map((c) => c.args[0].input.RequestItems?.[TABLE].Keys?.length)
    ).toEqual([100, 1]);
  });

  it("retries the keys DynamoDB leaves unprocessed", async () => {
    seed(customerItem(), customerItem({ id: "c2", slug: "bob" }));
    dynamo.on(QueryCommand).resolves({ Items: [dueAt("c1"), dueAt("c2")] });
    const c2Key = { PK: { S: "customer_c2" }, SK: { S: "profile" } };
    dynamo
      .on(BatchGetItemCommand)
      .resolvesOnce({
        Responses: { [TABLE]: [customerItem()] },
        UnprocessedKeys: { [TABLE]: { Keys: [c2Key] } },
      })
      .resolvesOnce({
        Responses: { [TABLE]: [customerItem({ id: "c2", slug: "bob" })] },
      });

    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(200);
    expect(
      res.body.addresses.map((a: { customerSlug: string }) => a.customerSlug)
    ).toEqual(["jane", "bob"]);
    const batches = dynamo.commandCalls(BatchGetItemCommand);
    expect(batches).toHaveLength(2);
    expect(batches[1].args[0].input.RequestItems).toEqual({
      [TABLE]: { Keys: [c2Key] },
    });
  });

  it("fails rather than drop keys still unprocessed after every attempt", async () => {
    dynamo.on(QueryCommand).resolves({ Items: [dueAt("c1")] });
    const c1Key = { PK: { S: "customer_c1" }, SK: { S: "profile" } };
    dynamo.on(BatchGetItemCommand).resolves({
      UnprocessedKeys: { [TABLE]: { Keys: [c1Key] } },
    });

    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(500);
    expect(dynamo.commandCalls(BatchGetItemCommand)).toHaveLength(
      batchGetRetry.attempts
    );
  });

  it("500s with a message when DynamoDB fails", async () => {
    dynamo.on(QueryCommand).rejects(new Error("boom"));
    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: "Internal server error",
    });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/addresses/due");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});
