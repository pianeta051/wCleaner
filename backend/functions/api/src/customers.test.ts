import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
  type QueryCommandInput,
} from "@aws-sdk/client-dynamodb";
import request from "supertest";
import {
  NOW,
  TABLE,
  addressItem,
  addressJson,
  app,
  asAnonymous,
  asUser,
  customerItem,
  customerJson,
  dynamo,
  encode,
  jobItem,
  resetMocks,
  seed,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

const BASE_FILTER = "begins_with(#PK, :pk) AND #SK = :sk AND #ST = :status";
const BASE_NAMES = { "#PK": "PK", "#SK": "SK", "#ST": "status" };
const BASE_VALUES = {
  ":pk": { S: "customer_" },
  ":sk": { S: "profile" },
  ":status": { S: "active" },
};

describe("GET /customers", () => {
  const K1 = {
    PK: { S: "customer_c1" },
    SK: { S: "profile" },
    status: { S: "active" },
  };

  it("pages with a token that round-trips into ExclusiveStartKey", async () => {
    dynamo.on(ScanCommand).callsFake((input) => {
      if (input.Select === "COUNT") return { Count: 2 };
      if (!input.ExclusiveStartKey)
        return { Items: [customerItem()], LastEvaluatedKey: K1 };
      return {
        Items: [
          customerItem({
            id: "c2",
            name: "Bob",
            slug: "bob",
            email: "bob@x.com",
          }),
        ],
      };
    });

    const first = await request(app).get("/customers?limit=1");
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      customers: [customerJson()],
      nextToken: encode(K1),
      totalCustomers: 2,
    });
    const scans = dynamo.commandCalls(ScanCommand).map((c) => c.args[0].input);
    expect(scans.find((i) => !i.Select)).toEqual({
      TableName: TABLE,
      IndexName: "status-index",
      Limit: 1,
      FilterExpression: BASE_FILTER,
      ExpressionAttributeNames: BASE_NAMES,
      ExpressionAttributeValues: BASE_VALUES,
    });
    expect(scans.find((i) => i.Select)).toEqual({
      TableName: TABLE,
      IndexName: "status-index",
      Select: "COUNT",
      FilterExpression: BASE_FILTER,
      ExpressionAttributeNames: BASE_NAMES,
      ExpressionAttributeValues: BASE_VALUES,
    });

    dynamo.resetHistory();
    const second = await request(app).get(
      `/customers?limit=1&nextToken=${first.body.nextToken}`
    );
    expect(second.body).toEqual({
      customers: [
        customerJson({
          id: "c2",
          name: "Bob",
          slug: "bob",
          email: "bob@x.com",
        }),
      ],
      nextToken: "",
      totalCustomers: 2,
    });
    const pageScan = dynamo
      .commandCalls(ScanCommand)
      .find((c) => !c.args[0].input.Select);
    expect(pageScan!.args[0].input.ExclusiveStartKey).toEqual(K1);
  });

  describe("with filtered (possibly empty) scan pages", () => {
    const key = (n: number) => ({
      PK: { S: `customer_k${n}` },
      SK: { S: "profile" },
      status: { S: "active" },
    });
    const customer = (id: string) =>
      customerItem({ id, name: id, slug: id, email: `${id}@x.com` });
    const json = (id: string) =>
      customerJson({ id, name: id, slug: id, email: `${id}@x.com` });

    // Each scan page by the key it starts from ("start" for none).
    const scanPages = (
      pages: Record<string, { items: string[]; next?: number }>
    ) =>
      dynamo.on(ScanCommand).callsFake((input) => {
        if (input.Select === "COUNT") return { Count: 9 };
        const from = input.ExclusiveStartKey?.PK?.S ?? "start";
        const { items, next } = pages[from];
        return {
          Items: items.map(customer),
          ...(next ? { LastEvaluatedKey: key(next) } : {}),
        };
      });
    const pageScans = () =>
      dynamo
        .commandCalls(ScanCommand)
        .map((c) => c.args[0].input)
        .filter((i) => !i.Select)
        .map((i) => [i.ExclusiveStartKey?.PK?.S, i.Limit]);

    it("keeps scanning until the page is full, then finds a next page past empty ones", async () => {
      scanPages({
        start: { items: ["a"], next: 1 },
        customer_k1: { items: [], next: 2 },
        customer_k2: { items: ["b"], next: 3 },
        customer_k3: { items: [], next: 4 },
        customer_k4: { items: ["c"] },
      });

      const res = await request(app).get("/customers?limit=2");
      expect(res.body).toEqual({
        customers: [json("a"), json("b")],
        nextToken: encode(key(3)),
        totalCustomers: 9,
      });
      expect(pageScans()).toEqual([
        [undefined, 2],
        ["customer_k1", 1],
        ["customer_k2", 1],
        ["customer_k3", 2],
        ["customer_k4", 2],
      ]);
    });

    it("returns no token when every remaining page is empty", async () => {
      scanPages({
        start: { items: ["a", "b"], next: 1 },
        customer_k1: { items: [], next: 2 },
        customer_k2: { items: [] },
      });

      const res = await request(app).get("/customers?limit=2");
      expect(res.body).toEqual({
        customers: [json("a"), json("b")],
        nextToken: "",
        totalCustomers: 9,
      });
      expect(pageScans()).toEqual([
        [undefined, 2],
        ["customer_k1", 2],
        ["customer_k2", 2],
      ]);
    });

    it("reads every page without a limit when pagination is disabled", async () => {
      scanPages({
        start: { items: ["a"], next: 1 },
        customer_k1: { items: [], next: 2 },
        customer_k2: { items: ["b", "c"] },
      });

      const res = await request(app).get(
        `/customers?paginationDisabled=true&limit=1&nextToken=${encode(key(1))}`
      );
      expect(res.body).toEqual({
        customers: [json("a"), json("b"), json("c")],
        nextToken: "",
        totalCustomers: 9,
      });
      expect(pageScans()).toEqual([
        [undefined, undefined],
        ["customer_k1", undefined],
        ["customer_k2", undefined],
      ]);
    });
  });

  it("filters by search text and upper-cased outcodes", async () => {
    dynamo
      .on(ScanCommand)
      .callsFake((input) =>
        input.Select === "COUNT" ? { Count: 0 } : { Items: [] }
      );
    const res = await request(app).get(
      "/customers?search=Jane&outcodeFilter=sw1a,%20e1"
    );
    expect(res.body).toEqual({
      customers: [],
      nextToken: "",
      totalCustomers: 0,
    });
    const scan = dynamo
      .commandCalls(ScanCommand)
      .find((c) => !c.args[0].input.Select)!;
    expect(scan.args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "status-index",
      Limit: 100,
      FilterExpression:
        `${BASE_FILTER} AND (contains(#NL, :name) OR contains(#EL, :email) OR contains(#AL, :address) OR contains(#PL, :postcode))` +
        " AND #OC IN (:outcode0, :outcode1)",
      ExpressionAttributeNames: {
        ...BASE_NAMES,
        "#NL": "name_lowercase",
        "#EL": "email_lowercase",
        "#AL": "address_lowercase",
        "#PL": "postcode_lowercase",
        "#OC": "outcode",
      },
      ExpressionAttributeValues: {
        ...BASE_VALUES,
        ":name": { S: "jane" },
        ":email": { S: "jane" },
        ":address": { S: "jane" },
        ":postcode": { S: "jane" },
        ":outcode0": { S: "SW1A" },
        ":outcode1": { S: "E1" },
      },
    });
  });

  it("search mode returns the first matches without count or token", async () => {
    dynamo.on(ScanCommand).resolves({ Items: [customerItem()] });
    const res = await request(app).get(
      "/customers?mode=search&search=%20Jane%20"
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ customers: [customerJson()] });
    const scans = dynamo.commandCalls(ScanCommand);
    expect(scans).toHaveLength(1);
    expect(scans[0].args[0].input).toMatchObject({
      Limit: 100,
      ExpressionAttributeValues: { ":name": { S: "jane" } },
    });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/customers");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/customers");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("GET /customers/:slug", () => {
  it("returns the customer with its cleaning addresses", async () => {
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        input.IndexName === "customer_slug"
          ? { Items: [customerItem()] }
          : { Items: [addressItem()] }
      );
    const res = await request(app).get("/customers/jane");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customer: { ...customerJson(), cleaningAddresses: [addressJson()] },
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "customer_slug",
      KeyConditionExpression: "slug = :slug",
      ExpressionAttributeValues: { ":slug": { S: "jane" } },
    });
  });

  it("404s when missing or deleted", async () => {
    const missing = await request(app).get("/customers/nobody");
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ message: "This customer does not exist" });

    dynamo
      .on(QueryCommand)
      .resolves({ Items: [customerItem({ status: "deleted" })] });
    const deleted = await request(app).get("/customers/jane");
    expect(deleted.status).toBe(404);
  });
});

describe("GET /customer-by-id/:id", () => {
  it("returns the customer", async () => {
    seed(customerItem());
    const res = await request(app).get("/customer-by-id/c1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ customer: customerJson() });
  });

  it("404s when missing", async () => {
    const res = await request(app).get("/customer-by-id/c1");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "This customer does not exist" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/customer-by-id/c1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("POST /customers", () => {
  const body = {
    name: "Jane Doe",
    email: "Jane@X.com",
    address: "1 High St",
    postcode: "sw1a 1aa",
    mainTelephone: "0700",
    secondTelephone: "",
    cleaningAddresses: [
      {
        name: "Home",
        address: "2 Low Rd",
        postcode: "E1 6AN",
        frequency: { value: 2, unit: "weeks" },
      },
    ],
  };

  const takenSlugs = (...slugs: string[]) =>
    dynamo.on(QueryCommand).callsFake((input) => {
      if (input.IndexName === "customer_slug") {
        const slug = input.ExpressionAttributeValues?.[":slug"].S ?? "";
        return { Items: slugs.includes(slug) ? [customerItem({ slug })] : [] };
      }
      return { Items: [] };
    });

  it("creates the profile with a unique slug and its addresses", async () => {
    takenSlugs("jane");
    const res = await request(app).post("/customers").send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customer: { ...body, id: expect.any(String), slug: "jane-2" },
    });
    const id = res.body.customer.id;

    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "customer_email",
      KeyConditionExpression: "email = :email",
      ExpressionAttributeValues: { ":email": { S: "Jane@X.com" } },
    });
    const puts = dynamo
      .commandCalls(PutItemCommand)
      .map((c) => c.args[0].input);
    expect(puts).toHaveLength(2);
    expect(puts[0]).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: `customer_${id}` },
        SK: { S: "profile" },
        name: { S: "Jane Doe" },
        name_lowercase: { S: "jane doe" },
        address: { S: "1 High St" },
        postcode: { S: "sw1a 1aa" },
        outcode: { S: "SW1A" },
        mainTelephone: { S: "0700" },
        secondTelephone: { S: "" },
        slug: { S: "jane-2" },
        status: { S: "active" },
        address_lowercase: { S: "1 high st" },
        postcode_lowercase: { S: "sw1a 1aa" },
        email: { S: "Jane@X.com" },
        email_lowercase: { S: "jane@x.com" },
      },
    });
    expect(puts[1]).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: `customer_${id}` },
        SK: { S: expect.stringMatching(/^address_.+/) },
        name: { S: "Home" },
        address: { S: "2 Low Rd" },
        postcode: { S: "E1 6AN" },
        outcode: { S: "E1" },
        status: { S: "active" },
        frequency_value: { N: "2" },
        frequency_unit: { S: "weeks" },
      },
    });
  });

  it("409s when the email is taken", async () => {
    dynamo.on(QueryCommand).resolves({ Items: [customerItem()] });
    const res = await request(app).post("/customers").send(body);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Email Already Exists" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("400s without a name", async () => {
    const res = await request(app)
      .post("/customers")
      .send({ ...body, name: "" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Name cannot be empty" });
  });

  it("422s on an invalid cleaning frequency", async () => {
    const res = await request(app)
      .post("/customers")
      .send({
        ...body,
        cleaningAddresses: [
          {
            ...body.cleaningAddresses[0],
            frequency: { value: 0, unit: "weeks" },
          },
        ],
      });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: "Invalid cleaning frequency" });
  });

  it("400s on an invalid postcode", async () => {
    const res = await request(app)
      .post("/customers")
      .send({ ...body, postcode: "SW1A1AA" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "INVALID_POSTCODE" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("400s on an incomplete cleaning address, before writing anything", async () => {
    const res = await request(app)
      .post("/customers")
      .send({
        ...body,
        cleaningAddresses: [{ name: "Home", address: "2 Low Rd" }],
      });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: "One of the cleaning addresses is invalid",
    });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("400s on an invalid cleaning address postcode, before writing anything", async () => {
    const res = await request(app)
      .post("/customers")
      .send({
        ...body,
        cleaningAddresses: [
          { ...body.cleaningAddresses[0], postcode: "E16AN" },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "INVALID_POSTCODE" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).post("/customers").send({ name: "Jane" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /customers/:id", () => {
  const isNameLookup = (filter = "") => filter.includes("#N = :n");
  const isAddresses = (input: QueryCommandInput) =>
    !input.IndexName &&
    input.ExpressionAttributeValues?.[":sk"]?.S?.startsWith("address");

  it("updates the profile, adds new addresses and edits existing ones", async () => {
    seed(
      customerItem(),
      addressItem(
        {},
        { frequency_value: { N: "1" }, frequency_unit: { S: "months" } }
      )
    );
    const DUE = Date.UTC(2026, 1, 15, 9, 0);
    dynamo.on(QueryCommand).callsFake((input) =>
      !isAddresses(input)
        ? { Items: [jobItem()] }
        : isNameLookup(input.FilterExpression)
        ? { Items: [] }
        : {
            Items: [
              addressItem(
                {},
                {
                  frequency_value: { N: "1" },
                  frequency_unit: { S: "months" },
                  due_date: { N: String(DUE) },
                }
              ),
            ],
          }
    );

    const res = await request(app)
      .put("/customers/c1")
      .send({
        name: "Janet",
        postcode: "e1 6an",
        cleaningAddresses: [
          { name: "New", address: "3 Mid St", postcode: "N1 9GU" },
          {
            id: "a1",
            name: "Home",
            address: "2 Low Rd",
            postcode: "E1 6AN",
            frequency: { value: 1, unit: "months" },
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customer: {
        id: "c1",
        name: "Janet",
        postcode: "e1 6an",
        cleaningAddresses: [
          {
            ...addressJson(),
            frequency: { value: 1, unit: "months" },
            dueDate: "2026-02-15",
          },
        ],
      },
    });

    const updates = dynamo
      .commandCalls(UpdateItemCommand)
      .map((c) => c.args[0].input);
    expect(updates).toHaveLength(3);
    expect(updates[0]).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "profile" } },
      UpdateExpression:
        "SET #N = :name, #NL = :name_lowercase, #P = :postcode, #PL = :postcode_lowercase, #OC = :outcode",
      ExpressionAttributeNames: {
        "#N": "name",
        "#NL": "name_lowercase",
        "#P": "postcode",
        "#PL": "postcode_lowercase",
        "#OC": "outcode",
      },
      ExpressionAttributeValues: {
        ":name": { S: "Janet" },
        ":name_lowercase": { S: "janet" },
        ":postcode": { S: "e1 6an" },
        ":postcode_lowercase": { S: "e1 6an" },
        ":outcode": { S: "E1" },
      },
    });
    expect(updates[1]).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      UpdateExpression:
        "SET #name = :name, #address = :address, #postcode = :postcode, #outcode = :outcode, #frequencyValue = :frequencyValue, #frequencyUnit = :frequencyUnit",
      ExpressionAttributeNames: {
        "#name": "name",
        "#address": "address",
        "#postcode": "postcode",
        "#outcode": "outcode",
        "#frequencyValue": "frequency_value",
        "#frequencyUnit": "frequency_unit",
      },
      ExpressionAttributeValues: {
        ":name": { S: "Home" },
        ":address": { S: "2 Low Rd" },
        ":postcode": { S: "E1 6AN" },
        ":outcode": { S: "E1" },
        ":frequencyValue": { N: "1" },
        ":frequencyUnit": { S: "months" },
      },
    });
    expect(updates[2]).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "address_a1" } },
      UpdateExpression: "SET #DDPK = :dueDatePk, #DD = :dueDate",
      ExpressionAttributeNames: { "#DDPK": "due_date_pk", "#DD": "due_date" },
      ExpressionAttributeValues: {
        ":dueDatePk": { N: "1" },
        ":dueDate": { N: String(DUE) },
      },
    });

    expect(
      dynamo.commandCalls(PutItemCommand)[0].args[0].input.Item
    ).toMatchObject({
      PK: { S: "customer_c1" },
      name: { S: "New" },
      outcode: { S: "N1" },
    });
    const lastCleaning = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input)
      .filter((input) => !isAddresses(input));
    expect(lastCleaning).toEqual([
      {
        TableName: TABLE,
        ExpressionAttributeNames: {
          "#PK": "PK",
          "#SK": "SK",
          "#JSTPK": "job_start_time_pk",
          "#START": "start",
          "#AI": "address_id",
          "#ST": "status",
        },
        ExpressionAttributeValues: {
          ":pk": { S: "customer_c1" },
          ":sk": { S: "job_" },
          ":aggregator": { N: "1" },
          ":number": { S: "N" },
          ":address_id": { S: "a1" },
          ":status": { S: "cancelled" },
        },
        KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :sk)",
        FilterExpression:
          "#JSTPK = :aggregator AND attribute_type(#START, :number) AND #AI = :address_id AND #ST <> :status",
        ProjectionExpression: "#START",
      },
    ]);
    expect(dynamo.commandCalls(ScanCommand)).toHaveLength(0);
  });

  it("404s for an unknown customer", async () => {
    const res = await request(app)
      .put("/customers/c1")
      .send({ name: "X", cleaningAddresses: [] });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not existing customer" });
  });

  it("409s when a new address name already exists", async () => {
    seed(customerItem());
    dynamo.on(QueryCommand).resolves({ Items: [addressItem()] });
    const res = await request(app)
      .put("/customers/c1")
      .send({
        name: "X",
        cleaningAddresses: [{ name: "Home", address: "a", postcode: "E1 6AN" }],
      });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Address name already exists" });
  });

  it("updates only the profile without cleaningAddresses", async () => {
    seed(customerItem());
    const res = await request(app).put("/customers/c1").send({ name: "X" });
    expect(res.status).toBe(200);
    expect(res.body.customer.cleaningAddresses).toEqual([]);
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(1);
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).put("/customers/c1").send({ name: "Jane" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("DELETE /customers/:id", () => {
  const isFutureJobs = (input: QueryCommandInput) =>
    input.ExpressionAttributeValues?.[":sk"]?.S === "job_";

  it("soft-deletes the profile and its addresses", async () => {
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        isFutureJobs(input)
          ? { Items: [] }
          : { Items: [addressItem(), addressItem({ id: "a2", name: "Work" })] }
      );
    const res = await request(app).delete("/customers/c1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Customer deleted" });

    const updates = dynamo
      .commandCalls(UpdateItemCommand)
      .map((c) => c.args[0].input);
    expect(updates).toHaveLength(3);
    expect({
      ...updates[0],
      UpdateExpression: updates[0].UpdateExpression?.replace(
        /\s+/g,
        " "
      ).trim(),
    }).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "customer_c1" }, SK: { S: "profile" } },
      UpdateExpression:
        "SET #status = :status, #address = :address, #mainTelephone = :mainTelephone, #secondTelephone = :secondTelephone REMOVE #email",
      ExpressionAttributeNames: {
        "#status": "status",
        "#address": "address",
        "#email": "email",
        "#mainTelephone": "mainTelephone",
        "#secondTelephone": "secondTelephone",
      },
      ExpressionAttributeValues: {
        ":status": { S: "deleted" },
        ":mainTelephone": { S: "" },
        ":secondTelephone": { S: "" },
        ":address": { S: "" },
      },
    });
    expect(updates.slice(1).map((u) => u.Key?.SK.S)).toEqual([
      "address_a1",
      "address_a2",
    ]);
    expect(updates[1].UpdateExpression).toBe("SET #S = :status REMOVE #A");

    const futureJobsQueries = dynamo
      .commandCalls(QueryCommand)
      .filter((c) => isFutureJobs(c.args[0].input));
    expect(futureJobsQueries).toHaveLength(1);
    expect(
      futureJobsQueries[0].args[0].input.ExpressionAttributeValues
    ).toEqual({
      ":pk": { S: "customer_c1" },
      ":sk": { S: "job_" },
      ":current_timestamp": { N: String(NOW) },
    });
    expect(dynamo.commandCalls(ScanCommand)).toHaveLength(0);
  });

  it("400s when an address has future jobs", async () => {
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        isFutureJobs(input)
          ? { Items: [jobItem()] }
          : { Items: [addressItem(), addressItem({ id: "a2", name: "Work" })] }
      );
    const res = await request(app).delete("/customers/c1");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "This customer has pending jobs" });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });

  it("deletes a customer with a single address, address included", async () => {
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        isFutureJobs(input) ? { Items: [] } : { Items: [addressItem()] }
      );
    const res = await request(app).delete("/customers/c1");
    expect(res.status).toBe(200);
    expect(
      dynamo
        .commandCalls(UpdateItemCommand)
        .map((c) => c.args[0].input.Key?.SK.S)
    ).toEqual(["profile", "address_a1"]);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).delete("/customers/c1");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});
