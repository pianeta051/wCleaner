import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DeleteItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import request from "supertest";
import {
  NOW,
  TABLE,
  app,
  asUser,
  dynamo,
  jobItem,
  jobTypeItem,
  resetMocks,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

// Answers the name/color uniqueness lookups with the given job types.
const existing = ({
  byName = [],
  byColor = [],
}: {
  byName?: string[];
  byColor?: string[];
}) =>
  dynamo.on(QueryCommand).callsFake((input) => {
    if (input.IndexName === "job_type_name")
      return { Items: byName.map((id) => jobTypeItem({ id })) };
    if (input.IndexName === "job_type_color")
      return { Items: byColor.map((id) => jobTypeItem({ id })) };
    return { Items: [] };
  });

describe("POST /job-type", () => {
  it("creates the job type", async () => {
    const res = await request(app)
      .post("/job-type")
      .send({ name: "Deep Clean", color: "#00ff00" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobType: { name: "Deep Clean", color: "#00ff00", id: expect.any(String) },
    });
    const queries = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input);
    expect(queries).toEqual([
      {
        TableName: TABLE,
        IndexName: "job_type_name",
        ExpressionAttributeNames: {
          "#N": "name_lowercase",
          "#PK": "PK",
          "#SK": "SK",
        },
        ExpressionAttributeValues: {
          ":name": { S: "deep clean" },
          ":pk": { S: "job_type_" },
          ":sk": { S: "definition" },
        },
        KeyConditionExpression: "#N = :name",
        FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk",
      },
      {
        TableName: TABLE,
        IndexName: "job_type_color",
        ExpressionAttributeValues: { ":color": { S: "#00ff00" } },
        KeyConditionExpression: "color = :color",
      },
    ]);
    expect(dynamo.commandCalls(PutItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: `job_type_${res.body.jobType.id}` },
        SK: { S: "definition" },
        name: { S: "Deep Clean" },
        name_lowercase: { S: "deep clean" },
        color: { S: "#00ff00" },
      },
    });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .post("/job-type")
      .send({ name: "a", color: "b" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "You must be Admin" });
  });

  it.each([
    [{ name: "", color: "#000" }, {}, "Name cannot be empty"],
    [{ name: "a", color: "" }, {}, "Color cannot be empty"],
    [
      { name: "a", color: "#000" },
      { byName: ["t1"] },
      "Name cannot be duplicated",
    ],
    [
      { name: "a", color: "#000" },
      { byColor: ["t1"] },
      "Color cannot be duplicated",
    ],
  ])("400s for %j with %j", async (body, taken, error) => {
    existing(taken);
    const res = await request(app).post("/job-type").send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });
});

describe("GET /job-types", () => {
  it("lists the job types, defaulting the color", async () => {
    asUser();
    const { color: _c, ...noColor } = jobTypeItem({
      id: "t2",
      name: "Windows",
    });
    dynamo.on(ScanCommand).resolves({ Items: [jobTypeItem(), noColor] });
    const res = await request(app).get("/job-types");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobTypes: [
        { id: "t1", name: "Regular", color: "#ff0000" },
        { id: "t2", name: "Windows", color: "#999999" },
      ],
    });
    expect(dynamo.commandCalls(ScanCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      ExpressionAttributeNames: { "#PK": "PK", "#SK": "SK" },
      ExpressionAttributeValues: {
        ":sk": { S: "definition" },
        ":pk": { S: "job_type" },
      },
      FilterExpression: "begins_with(#PK, :pk) AND #SK = :sk",
    });
  });
});

describe("PUT /job-type/:jobTypeId", () => {
  it("updates name and color, allowing its own name/color", async () => {
    existing({ byColor: ["t1"] });
    const res = await request(app)
      .put("/job-type/t1")
      .send({ name: "Regular+", color: "#ff0000" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobType: { name: "Regular+", color: "#ff0000" },
    });
    // Current behaviour: name_lowercase (used for the uniqueness lookup) isn't updated.
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "job_type_t1" }, SK: { S: "definition" } },
      UpdateExpression: "SET #N = :name, #C = :color",
      ExpressionAttributeNames: { "#N": "name", "#C": "color" },
      ExpressionAttributeValues: {
        ":name": { S: "Regular+" },
        ":color": { S: "#ff0000" },
      },
    });
  });

  it("400s when another job type has the name", async () => {
    existing({ byName: ["t2"] });
    const res = await request(app)
      .put("/job-type/t1")
      .send({ name: "Windows", color: "#ff0000" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Name cannot be duplicated" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/job-type/t1")
      .send({ name: "a", color: "b" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });
});

describe("DELETE /job-type/:jobTypeId", () => {
  it("deletes the definition and unlinks its jobs", async () => {
    dynamo.on(QueryCommand).resolves({
      Items: [jobItem(), jobItem({ customerId: "c2", id: "j2" })],
    });
    const res = await request(app).delete("/job-type/t1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Job Type Deleted" });
    expect(dynamo.commandCalls(DeleteItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "job_type_t1" }, SK: { S: "definition" } },
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "job_type_id",
      ExpressionAttributeNames: { "#JTI": "job_type_id" },
      ExpressionAttributeValues: { ":job_type_id": { S: "t1" } },
      KeyConditionExpression: "#JTI = :job_type_id",
    });
    expect(
      dynamo.commandCalls(UpdateItemCommand).map((c) => c.args[0].input)
    ).toEqual([
      {
        TableName: TABLE,
        Key: { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
        ExpressionAttributeNames: { "#JTI": "job_type_id" },
        UpdateExpression: "REMOVE #JTI",
      },
      {
        TableName: TABLE,
        Key: { PK: { S: "customer_c2" }, SK: { S: "job_j2" } },
        ExpressionAttributeNames: { "#JTI": "job_type_id" },
        UpdateExpression: "REMOVE #JTI",
      },
    ]);
  });

  it("unlinks the jobs on every page", async () => {
    const lastKey = { PK: { S: "customer_c1" }, SK: { S: "job_j1" } };
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        input.ExclusiveStartKey
          ? { Items: [jobItem({ customerId: "c2", id: "j2" })] }
          : { Items: [jobItem()], LastEvaluatedKey: lastKey }
      );
    const res = await request(app).delete("/job-type/t1");
    expect(res.status).toBe(200);
    expect(
      dynamo.commandCalls(UpdateItemCommand).map((c) => c.args[0].input.Key)
    ).toEqual([
      { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
      { PK: { S: "customer_c2" }, SK: { S: "job_j2" } },
    ]);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).delete("/job-type/t1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.commandCalls(DeleteItemCommand)).toHaveLength(0);
  });
});
