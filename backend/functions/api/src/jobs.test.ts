import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConditionalCheckFailedException,
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import { AdminGetUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import request from "supertest";
import {
  HOUR,
  NOW,
  T0,
  TABLE,
  addressItem,
  app,
  asAnonymous,
  asUser,
  cognito,
  customerItem,
  customerJson,
  dynamo,
  encode,
  jobItem,
  jobTypeItem,
  resetMocks,
  seed,
  userInfo,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

// mapJob output for jobItem() defaults, without enrichment.
const jobJson = (overrides: Record<string, unknown> = {}) => ({
  id: "j1",
  customerId: "c1",
  date: "2026-01-15",
  startTime: "09:00",
  endTime: "11:00",
  price: 50,
  jobTypeId: "t1",
  addressId: "a1",
  status: "pending",
  paymentMethod: "none",
  ...overrides,
});

const C2 = { id: "c2", name: "Bob", slug: "bob", email: "bob@x.com" };

describe("GET /jobs", () => {
  it("returns every job enriched with customer, address and assignee for admins", async () => {
    seed(customerItem(), customerItem(C2), addressItem());
    dynamo.on(QueryCommand).resolves({
      Items: [
        jobItem(),
        jobItem({
          customerId: "c2",
          id: "j2",
          addressId: "a9",
          assignedTo: "ghost-sub",
        }),
      ],
    });

    const res = await request(app).get("/jobs");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobs: [
        {
          ...jobJson(),
          customer: customerJson(),
          address: "2 Low Rd",
          postcode: "E1 6AN",
          assignedTo: userInfo("user-sub"),
        },
        {
          ...jobJson({ id: "j2", customerId: "c2", addressId: "a9" }),
          customer: customerJson(C2),
          address: "Unknown",
          postcode: "",
          assignedTo: {
            sub: "ghost-sub",
            name: "Deleted user",
            email: "",
            color: "#a8a8a8ff",
          },
        },
      ],
      nextToken: "",
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "job_start_time",
      ScanIndexForward: true,
      ExpressionAttributeNames: { "#SK": "SK", "#JSTPK": "job_start_time_pk" },
      ExpressionAttributeValues: {
        ":sk": { S: "job_" },
        ":aggregator": { N: "1" },
      },
      FilterExpression: "begins_with(#SK, :sk)",
      KeyConditionExpression: "#JSTPK = :aggregator",
      Limit: 50,
    });
    // One lookup per distinct assignee, none for the caller.
    expect(
      cognito
        .commandCalls(AdminGetUserCommand)
        .map((c) => c.args[0].input.Username)
        .sort()
    ).toEqual(["ghost-sub", "user-sub"]);
  });

  it("returns only the caller's jobs, without assignedTo, for non-admins", async () => {
    asUser();
    seed(customerItem(), addressItem());
    dynamo.on(QueryCommand).resolves({ Items: [jobItem()] });

    const res = await request(app).get("/jobs");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobs: [
        {
          ...jobJson(),
          customer: customerJson(),
          address: "2 Low Rd",
          postcode: "E1 6AN",
        },
      ],
      nextToken: "",
    });
    const input = dynamo.commandCalls(QueryCommand)[0].args[0].input;
    expect(input.FilterExpression).toBe(
      "(#AT = :assigned_to) AND (begins_with(#SK, :sk))"
    );
    expect(input.ExpressionAttributeNames).toEqual({
      "#SK": "SK",
      "#JSTPK": "job_start_time_pk",
      "#AT": "assigned_to",
    });
    expect(input.ExpressionAttributeValues?.[":assigned_to"]).toEqual({
      S: "user-sub",
    });
    // No assignee lookups, and the caller's attributes aren't needed here.
    expect(cognito.commandCalls(AdminGetUserCommand)).toHaveLength(0);
  });

  it("pages with a token that round-trips into ExclusiveStartKey", async () => {
    seed(customerItem(), addressItem());
    const K1 = {
      PK: { S: "customer_c1" },
      SK: { S: "job_j50" },
      start: { N: String(T0) },
    };
    const page1 = Array.from({ length: 50 }, (_v, i) =>
      jobItem({ id: `j${i + 1}` })
    );
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        input.ExclusiveStartKey
          ? { Items: [jobItem({ id: "j51" })] }
          : { Items: page1, LastEvaluatedKey: K1 }
      );

    const first = await request(app).get(
      "/jobs?start=2026-01-01&end=2026-01-31&order=desc"
    );
    expect(first.status).toBe(200);
    expect(first.body.jobs).toHaveLength(50);
    expect(first.body.nextToken).toBe(encode(K1));
    const queries = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input);
    expect(queries[0]).toMatchObject({
      ScanIndexForward: false,
      KeyConditionExpression:
        "#JSTPK = :aggregator AND #S BETWEEN :start AND :end",
      ExpressionAttributeValues: {
        ":start": { N: String(Date.UTC(2026, 0, 1)) },
        ":end": { N: String(Date.UTC(2026, 0, 31, 23, 59, 59, 999)) },
      },
      Limit: 50,
    });
    expect(queries[1]).toMatchObject({ ExclusiveStartKey: K1, Limit: 50 });

    dynamo.resetHistory();
    const second = await request(app).get(
      `/jobs?nextToken=${first.body.nextToken}`
    );
    expect(second.body.jobs.map((j: { id: string }) => j.id)).toEqual(["j51"]);
    expect(second.body.nextToken).toBe("");
    expect(
      dynamo.commandCalls(QueryCommand)[0].args[0].input.ExclusiveStartKey
    ).toEqual(K1);
  });

  it("reads every page without a limit when paginate=false", async () => {
    const K1 = { PK: { S: "customer_c1" }, SK: { S: "job_j1" } };
    const K2 = { PK: { S: "customer_c1" }, SK: { S: "job_j9" } };
    dynamo.on(QueryCommand).callsFake((input) => {
      const from = input.ExclusiveStartKey?.SK?.S;
      if (!from) return { Items: [jobItem()], LastEvaluatedKey: K1 };
      if (from === "job_j1") return { Items: [], LastEvaluatedKey: K2 };
      return { Items: [jobItem({ id: "j2" })] };
    });

    const res = await request(app).get(
      `/jobs?paginate=false&nextToken=${encode(K1)}`
    );
    expect(res.status).toBe(200);
    expect(res.body.jobs.map((j: { id: string }) => j.id)).toEqual([
      "j1",
      "j2",
    ]);
    expect(res.body.nextToken).toBe("");
    expect(
      dynamo
        .commandCalls(QueryCommand)
        .map((c) => [c.args[0].input.ExclusiveStartKey, c.args[0].input.Limit])
    ).toEqual([
      [undefined, undefined],
      [K1, undefined],
      [K2, undefined],
    ]);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/jobs");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
  });
});

describe("GET /jobs/overdue", () => {
  const TODAY = Date.UTC(2026, 2, 1);

  it("returns pending jobs before today with their customer for admins", async () => {
    seed(customerItem());
    dynamo.on(QueryCommand).resolves({ Items: [jobItem()] });
    const res = await request(app).get("/jobs/overdue");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobs: [{ ...jobJson(), customer: customerJson() }],
      total: 1,
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "job_start_time",
      ScanIndexForward: false,
      KeyConditionExpression: "#JSTPK = :aggregator AND #START < :todayStart",
      FilterExpression:
        "begins_with(#SK, :jobPrefix) AND (#STATUS = :pending OR attribute_not_exists(#STATUS))",
      ExpressionAttributeNames: {
        "#JSTPK": "job_start_time_pk",
        "#START": "start",
        "#SK": "SK",
        "#STATUS": "status",
      },
      ExpressionAttributeValues: {
        ":aggregator": { N: "1" },
        ":todayStart": { N: String(TODAY) },
        ":jobPrefix": { S: "job_" },
        ":pending": { S: "pending" },
      },
    });
  });

  it("filters by assignee for non-admins", async () => {
    asUser();
    const res = await request(app).get("/jobs/overdue");
    expect(res.body).toEqual({ jobs: [], total: 0 });
    const input = dynamo.commandCalls(QueryCommand)[0].args[0].input;
    expect(input.FilterExpression).toBe(
      "begins_with(#SK, :jobPrefix) AND (#STATUS = :pending OR attribute_not_exists(#STATUS)) AND #AT = :assignedTo"
    );
    expect(input.ExpressionAttributeNames?.["#AT"]).toBe("assigned_to");
    expect(input.ExpressionAttributeValues?.[":assignedTo"]).toEqual({
      S: "user-sub",
    });
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/jobs/overdue");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
  });

  it("500s with a message when DynamoDB fails", async () => {
    dynamo.on(QueryCommand).rejects(new Error("boom"));
    const res = await request(app).get("/jobs/overdue");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });
});

describe("GET /customers/:customerId/jobs/:jobId", () => {
  const seedJob = () =>
    seed(customerItem(), jobItem(), jobTypeItem(), addressItem());

  it("returns the job with assignee, job type name and address for admins", async () => {
    seedJob();
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      job: {
        ...jobJson(),
        customer: customerJson(),
        assignedTo: userInfo("user-sub"),
        jobTypeName: "Regular",
        address: "2 Low Rd",
        postcode: "E1 6AN",
      },
    });
  });

  it("returns a restricted customer to its assignee", async () => {
    asUser();
    seedJob();
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      job: {
        ...jobJson(),
        customer: {
          id: "c1",
          slug: "jane",
          name: "Jane Doe",
          address: "1 High St",
          postcode: "SW1A 1AA",
          fileUrls: [],
          notes: [],
        },
        jobTypeName: "Regular",
        address: "2 Low Rd",
        postcode: "E1 6AN",
      },
    });
  });

  it("401s for a non-admin who isn't the assignee", async () => {
    asUser("other-sub");
    seedJob();
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "User not allowed to visit this job" });
  });

  it("404s for an unknown job", async () => {
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "The job doesn't exist" });
  });

  it("500s when anything else fails", async () => {
    asUser();
    seed(jobItem());
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });

  it("401s without a caller", async () => {
    asAnonymous();
    seedJob();
    const res = await request(app).get("/customers/c1/jobs/j1");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
  });
});

describe("GET /customers/:customerId/jobs", () => {
  it("applies the filters and enriches with address and assignee for admins", async () => {
    seed(addressItem());
    const {
      status: _s,
      payment_method: _p,
      ...withoutStatus
    } = jobItem({ assignedTo: "other-sub" });
    dynamo.on(QueryCommand).resolves({ Items: [withoutStatus] });

    const res = await request(app).get(
      "/customers/c1/jobs?assignedTo=other-sub&jobTypeId=t1&addressId=a1&minPrice=10&maxPrice=100&start=2026-01-01&order=asc&limit=5"
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jobs: [
        {
          ...jobJson(),
          address: "2 Low Rd",
          postcode: "E1 6AN",
          assignedTo: userInfo("other-sub"),
        },
      ],
      nextToken: "",
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "job_start_time",
      KeyConditionExpression: "#JSTPK = :aggregator AND #S >= :start",
      FilterExpression:
        "(#AT = :assigned_to) AND (#JT = :job_type_id) AND (#AID = :address_id) AND (#P BETWEEN :min_price AND :max_price) AND (#PK = :pk AND begins_with(#SK, :sk))",
      ExpressionAttributeNames: {
        "#PK": "PK",
        "#SK": "SK",
        "#JSTPK": "job_start_time_pk",
        "#AT": "assigned_to",
        "#JT": "job_type_id",
        "#AID": "address_id",
        "#P": "price",
        "#S": "start",
      },
      ExpressionAttributeValues: {
        ":pk": { S: "customer_c1" },
        ":sk": { S: "job_" },
        ":aggregator": { N: "1" },
        ":assigned_to": { S: "other-sub" },
        ":job_type_id": { S: "t1" },
        ":address_id": { S: "a1" },
        ":min_price": { N: "10" },
        ":max_price": { N: "100" },
        ":start": { N: String(Date.UTC(2026, 0, 1)) },
      },
      ScanIndexForward: true,
      Limit: 5,
    });
  });

  it("pages with a token that round-trips into ExclusiveStartKey", async () => {
    const K1 = {
      PK: { S: "customer_c1" },
      SK: { S: "job_j1" },
      start: { N: String(T0) },
    };
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        input.ExclusiveStartKey
          ? { Items: [jobItem({ id: "j2", start: T0 + 24 * HOUR })] }
          : { Items: [jobItem()], LastEvaluatedKey: K1 }
      );

    const first = await request(app).get("/customers/c1/jobs?limit=1");
    expect(first.body.jobs.map((j: { id: string }) => j.id)).toEqual(["j1"]);
    expect(first.body.nextToken).toBe(encode(K1));
    expect(dynamo.commandCalls(QueryCommand)[1].args[0].input).toMatchObject({
      ExclusiveStartKey: K1,
      Limit: 1,
    });

    dynamo.resetHistory();
    const second = await request(app).get(
      `/customers/c1/jobs?limit=1&nextToken=${first.body.nextToken}`
    );
    expect(second.body).toEqual({
      jobs: [
        {
          ...jobJson({ id: "j2", date: "2026-01-16" }),
          address: "Unknown",
          postcode: "",
          assignedTo: userInfo("user-sub"),
        },
      ],
      nextToken: "",
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toMatchObject({
      ExclusiveStartKey: K1,
      Limit: 1,
    });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/customers/c1/jobs");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("POST /customers/:customerId/job", () => {
  const body = {
    date: "2026-01-20",
    startTime: "10:00",
    endTime: "12:00",
    price: 60,
    jobTypeId: "t1",
    addressId: "a1",
    assignedTo: "other-sub",
  };
  const START = Date.UTC(2026, 0, 20, 10);
  const END = Date.UTC(2026, 0, 20, 12);

  it("creates the job for the given assignee and refreshes the address due date", async () => {
    seed(
      customerItem(),
      addressItem(
        {},
        { frequency_value: { N: "2" }, frequency_unit: { S: "weeks" } }
      )
    );
    dynamo.on(QueryCommand).resolves({ Items: [jobItem({ start: START })] });

    const res = await request(app).post("/customers/c1/job").send(body);
    expect(res.status).toBe(200);
    // Current behaviour: assignedTo pairs the assignee's sub with the caller's email/name/color.
    expect(res.body).toEqual({
      job: {
        ...body,
        start: START,
        end: END,
        id: expect.any(String),
        customerId: "c1",
        assignedTo: {
          sub: "other-sub",
          email: "ada@x.com",
          name: "Ada Admin",
          color: "#111111",
        },
      },
    });
    expect(dynamo.commandCalls(PutItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: "customer_c1" },
        SK: { S: `job_${res.body.job.id}` },
        assigned_to: { S: "other-sub" },
        start: { N: String(START) },
        end: { N: String(END) },
        price: { N: "60" },
        job_start_time_pk: { N: "1" },
        job_type_id: { S: "t1" },
        address_id: { S: "a1" },
        status: { S: "pending" },
        payment_method: { S: "none" },
      },
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      UpdateExpression: "SET #DDPK = :dueDatePk, #DD = :dueDate",
      ExpressionAttributeNames: { "#DDPK": "due_date_pk", "#DD": "due_date" },
      ExpressionAttributeValues: {
        ":dueDatePk": { N: "1" },
        ":dueDate": { N: String(Date.UTC(2026, 1, 3, 10)) },
      },
    });
  });

  it("assigns the job to the caller without an assignee and clears the due date without a frequency", async () => {
    seed(customerItem(), addressItem());
    const { assignedTo: _a, ...unassigned } = body;
    const res = await request(app).post("/customers/c1/job").send(unassigned);
    expect(res.status).toBe(200);
    expect(res.body.job.assignedTo).toEqual(userInfo("admin-sub"));
    expect(
      dynamo.commandCalls(PutItemCommand)[0].args[0].input.Item?.assigned_to
    ).toEqual({
      S: "admin-sub",
    });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      UpdateExpression: "REMOVE #DD",
      ExpressionAttributeNames: { "#DD": "due_date" },
    });
  });

  it("404s for an unknown customer", async () => {
    const res = await request(app).post("/customers/c1/job").send(body);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Customer not registered!" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).post("/customers/c1/job").send(body);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /customers/:customerId/jobs/:jobId", () => {
  const body = {
    date: "2026-01-20",
    startTime: "10:00",
    endTime: "12:00",
    price: 70,
    jobTypeId: "t2",
    addressId: "a1",
    status: "completed",
    paymentMethod: "cash",
    assignedTo: "other-sub",
  };

  it("updates every given field", async () => {
    seed(addressItem());
    const res = await request(app).put("/customers/c1/jobs/j1").send(body);
    expect(res.status).toBe(200);
    const { assignedTo: _a, ...rest } = body;
    expect(res.body).toEqual({
      job: {
        ...rest,
        start: Date.UTC(2026, 0, 20, 10),
        end: Date.UTC(2026, 0, 20, 12),
        id: "j1",
      },
    });
    const updates = dynamo
      .commandCalls(UpdateItemCommand)
      .map((c) => c.args[0].input);
    expect(updates[0]).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
      UpdateExpression:
        "SET #ST = :start, #ET = :end, #P = :price, #A = :assigned_to, #JT = :job_type_id, #AD = :address_id, #STT = :status, #PM = :payment_method",
      ExpressionAttributeNames: {
        "#ST": "start",
        "#ET": "end",
        "#P": "price",
        "#A": "assigned_to",
        "#JT": "job_type_id",
        "#AD": "address_id",
        "#STT": "status",
        "#PM": "payment_method",
      },
      ExpressionAttributeValues: {
        ":start": { N: String(Date.UTC(2026, 0, 20, 10)) },
        ":end": { N: String(Date.UTC(2026, 0, 20, 12)) },
        ":price": { N: "70" },
        ":assigned_to": { S: "other-sub" },
        ":job_type_id": { S: "t2" },
        ":address_id": { S: "a1" },
        ":status": { S: "completed" },
        ":payment_method": { S: "cash" },
      },
    });
    expect(updates[1].UpdateExpression).toBe("REMOVE #DD");
  });

  it("401s for non-admins", async () => {
    asUser();
    const res = await request(app).put("/customers/c1/jobs/j1").send(body);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });
});

describe("PUT /customers/:customerId/jobs/:jobId/status", () => {
  it("updates the status and refreshes the due date", async () => {
    seed(customerItem(), jobItem(), addressItem());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "completed" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "completed" });
    const updates = dynamo
      .commandCalls(UpdateItemCommand)
      .map((c) => c.args[0].input);
    expect(updates[0]).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
      UpdateExpression: "SET #ST = :status",
      ConditionExpression: "attribute_exists(PK)",
      ExpressionAttributeNames: { "#ST": "status" },
      ExpressionAttributeValues: { ":status": { S: "completed" } },
    });
    // The route's own read is the only one.
    expect(
      dynamo.commandCalls(GetItemCommand).map((c) => c.args[0].input.Key)
    ).toEqual([
      { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
      { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
    ]);
    expect(updates[1]).toMatchObject({
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      UpdateExpression: "REMOVE #DD",
    });
  });

  it("lets the assignee update it", async () => {
    asUser();
    seed(customerItem(), jobItem());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "completed" });
    expect(res.status).toBe(200);
  });

  it("403s for a non-admin who isn't the assignee", async () => {
    asUser("other-sub");
    seed(customerItem(), jobItem());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "completed" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
  });

  it("400s without a status or for cancelled", async () => {
    seed(customerItem(), jobItem());
    const missing = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({});
    expect(missing.status).toBe(400);
    expect(missing.body).toEqual({ error: "Missing status value" });
    const cancelled = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "cancelled" });
    expect(cancelled.status).toBe(400);
    expect(cancelled.body).toEqual({
      error: "Status 'cancelled' cannot be updated via this endpoint",
    });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });

  it("404s for an unknown job", async () => {
    const res = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "completed" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Job not found" });
  });

  it("404s when the job is deleted before the update", async () => {
    seed(jobItem());
    dynamo
      .on(UpdateItemCommand)
      .rejects(
        new ConditionalCheckFailedException({ message: "gone", $metadata: {} })
      );
    const res = await request(app)
      .put("/customers/c1/jobs/j1/status")
      .send({ status: "completed" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Job not found" });
  });
});

describe("DELETE /customers/:customerId/job/:jobId", () => {
  it("deletes the job and refreshes the due date", async () => {
    seed(customerItem(), jobItem(), addressItem());
    const res = await request(app).delete("/customers/c1/job/j1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Job Deleted" });
    expect(dynamo.commandCalls(DeleteItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "job_j1" } },
    });
    expect(
      dynamo.commandCalls(UpdateItemCommand)[0].args[0].input.UpdateExpression
    ).toBe("REMOVE #DD");
  });

  it("404s for an unknown job", async () => {
    const res = await request(app).delete("/customers/c1/job/j1");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "JOB_NOT_FOUND" });
    expect(dynamo.commandCalls(DeleteItemCommand)).toHaveLength(0);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).delete("/customers/c1/job/j1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).delete("/customers/c1/job/j1");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});
