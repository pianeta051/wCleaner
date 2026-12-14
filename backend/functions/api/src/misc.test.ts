import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScanCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { AdminGetUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import request from "supertest";
import {
  NOW,
  TABLE,
  app,
  asAnonymous,
  asUser,
  cognito,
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

const withOutcode = (id: string, outcode?: string) => {
  const { outcode: _o, ...item } = customerItem({ id });
  return outcode ? { ...item, outcode: { S: outcode } } : item;
};

describe("GET /outcodes", () => {
  it("returns the distinct outcodes of active customers", async () => {
    dynamo.on(ScanCommand).resolves({
      Items: [
        withOutcode("c1", "SW1A"),
        withOutcode("c2", "SW1A"),
        withOutcode("c3", "E1"),
        withOutcode("c4"),
      ],
    });
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ outcodes: ["SW1A", "E1"] });
    expect(dynamo.commandCalls(ScanCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "status-index",
      FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk AND #ST = :status",
      ExpressionAttributeNames: { "#PK": "PK", "#SK": "SK", "#ST": "status" },
      ExpressionAttributeValues: {
        ":pk": { S: "customer_" },
        ":sk": { S: "profile" },
        ":status": { S: "active" },
      },
    });
  });

  it("reads every scan page", async () => {
    const K1 = {
      PK: { S: "customer_c1" },
      SK: { S: "profile" },
      status: { S: "active" },
    };
    dynamo
      .on(ScanCommand)
      .callsFake((input) =>
        input.ExclusiveStartKey
          ? { Items: [withOutcode("c2", "E1")] }
          : { Items: [withOutcode("c1", "SW1A")], LastEvaluatedKey: K1 }
      );
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ outcodes: ["SW1A", "E1"] });
  });

  it("500s with a generic message when DynamoDB fails", async () => {
    dynamo.on(ScanCommand).rejects(new Error("boom"));
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /customers/:customerId/files", () => {
  it("replaces the customer's fileUrls", async () => {
    seed(customerItem());
    const res = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: ["a.png", "b.pdf"] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customer: { id: "c1", fileUrls: ["a.png", "b.pdf"] },
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "profile" } },
      UpdateExpression: "SET #F = :fileUrls",
      ExpressionAttributeNames: { "#F": "fileUrls" },
      ExpressionAttributeValues: {
        ":fileUrls": { L: [{ S: "a.png" }, { S: "b.pdf" }] },
      },
    });
  });

  it("400s unless fileUrls is an array of strings", async () => {
    const notArray = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: "a.png" });
    expect(notArray.status).toBe(400);
    expect(notArray.body).toEqual({
      error: "FileUrls must be an array of strings",
    });
    const notStrings = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: ["a", 1] });
    expect(notStrings.status).toBe(400);
    expect(notStrings.body).toEqual({
      error: "FileUrls must contain only strings",
    });
  });

  it("404s for an unknown customer", async () => {
    const res = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: [] });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not existing customer" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: [] });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app)
      .put("/customers/c1/files")
      .send({ fileUrls: [] });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("caller lookup", () => {
  it("doesn't fetch the caller's Cognito attributes on routes that don't use them", async () => {
    asUser();
    const res = await request(app).get("/job-types");
    expect(res.status).toBe(200);
    expect(cognito.calls()).toHaveLength(0);
  });

  it("fetches them once on routes that do", async () => {
    seed(customerItem());
    const res = await request(app)
      .post("/customers/c1/note")
      .send({ title: "Gate", content: "Code 1234" });
    expect(res.body.note.author).toBe("Ada Admin");
    expect(
      cognito.commandCalls(AdminGetUserCommand).map((c) => c.args[0].input)
    ).toEqual([{ UserPoolId: "eu-west-2_pool", Username: "admin-sub" }]);
  });

  it("skips it without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/job-types");
    expect(res.status).toBe(200);
    expect(cognito.calls()).toHaveLength(0);
  });
});

describe("error handler", () => {
  it("400s on malformed JSON", async () => {
    const res = await request(app)
      .post("/customers")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("answers an ApiError with its status and message", async () => {
    asUser();
    const res = await request(app).delete("/job-type/t1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
  });

  it("answers an ApiError without a route message with its code", async () => {
    const res = await request(app).delete("/customers/c1/job/j1");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "JOB_NOT_FOUND" });
  });

  it("401s on admin routes without a caller", async () => {
    asAnonymous();
    const res = await request(app).put("/settings/invoice").send({});
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
  });

  it("answers anything else with a generic 500 and logs it", async () => {
    const boom = new Error("secret details");
    dynamo.on(ScanCommand).rejects(boom);
    const res = await request(app).get("/outcodes");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
    expect(console.error).toHaveBeenCalledWith(boom);
  });
});
