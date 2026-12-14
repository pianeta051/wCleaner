import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GetItemCommand,
  QueryCommand,
  TransactWriteItemsCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import request from "supertest";
import type { Item } from "./types";
import {
  NOW,
  T0,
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

const invoicedJob = ({ id = "j1", number = 42 } = {}, extra: Item = {}) =>
  jobItem(
    { id },
    {
      invoice_number: { N: String(number) },
      invoice_date: { N: String(T0) },
      invoice_description: { S: "Window clean" },
      invoice_address_id: { S: "a1" },
      job_invoice_pk: { N: "1" },
      ...extra,
    }
  );

const invoiceJson = ({ id = "j1", number = 42 } = {}) => ({
  jobId: id,
  customerId: "c1",
  invoiceNumber: `CWC${String(number).padStart(5, "0")}`,
  invoiceNumberRaw: number,
  date: T0,
  description: "Window clean",
  addressId: "a1",
  paid: false,
});

const JOB_KEY = { PK: { S: "customer_c1" }, SK: { S: "job_j1" } };

describe("GET /invoices", () => {
  it("returns invoices with address and customer", async () => {
    seed(customerItem(), addressItem());
    dynamo.on(QueryCommand).resolves({ Items: [invoicedJob()] });
    const res = await request(app).get("/invoices");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      invoices: [
        { ...invoiceJson(), address: addressJson(), customer: customerJson() },
      ],
      nextToken: "",
    });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "invoice_number",
      KeyConditionExpression: "#JIPK = :one",
      ExpressionAttributeNames: { "#JIPK": "job_invoice_pk" },
      ExpressionAttributeValues: { ":one": { N: "1" } },
      ScanIndexForward: false,
      Limit: 50,
    });
  });

  it("sorts by date with a date range in the key condition and a paid filter", async () => {
    await request(app).get(
      "/invoices?sortBy=invoiceDate&sortDirection=asc&from=1&to=2&paid=true"
    );
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "invoice_date",
      KeyConditionExpression: "#JIPK = :one AND #d BETWEEN :from AND :to",
      FilterExpression: "#PM <> :none",
      ExpressionAttributeNames: {
        "#JIPK": "job_invoice_pk",
        "#d": "start",
        "#PM": "payment_method",
      },
      ExpressionAttributeValues: {
        ":one": { N: "1" },
        ":from": { N: "1" },
        ":to": { N: "2" },
        ":none": { S: "none" },
      },
      ScanIndexForward: true,
      Limit: 50,
    });
  });

  it("filters dates in the filter expression when sorting by number", async () => {
    await request(app).get("/invoices?from=1&paid=false");
    const input = dynamo.commandCalls(QueryCommand)[0].args[0].input;
    expect(input.KeyConditionExpression).toBe("#JIPK = :one");
    expect(input.FilterExpression).toBe("(#d >= :from) AND (#PM = :none)");
  });

  it("pages with a token that round-trips into ExclusiveStartKey", async () => {
    const K1 = {
      PK: { S: "customer_c1" },
      SK: { S: "job_j1" },
      invoice_number: { N: "42" },
    };
    // A full first page (PAGE_SIZE 50), so the page doesn't keep filling from K1.
    const page1 = Array.from({ length: 50 }, (_v, i) =>
      invoicedJob({ id: `p${i}`, number: 100 - i })
    );
    dynamo
      .on(QueryCommand)
      .callsFake((input) =>
        input.ExclusiveStartKey
          ? { Items: [invoicedJob({ id: "j2", number: 41 })] }
          : { Items: page1, LastEvaluatedKey: K1 }
      );
    const first = await request(app).get("/invoices");
    expect(first.body.invoices).toHaveLength(50);
    expect(first.body.nextToken).toBe(encode(K1));
    dynamo.resetHistory();
    const second = await request(app).get(
      `/invoices?nextToken=${first.body.nextToken}`
    );
    expect(second.body.invoices.map((i: { jobId: string }) => i.jobId)).toEqual(
      ["j2"]
    );
    expect(second.body.nextToken).toBe("");
    expect(
      dynamo.commandCalls(QueryCommand)[0].args[0].input.ExclusiveStartKey
    ).toEqual(K1);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/invoices");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/invoices");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("GET /customers/:customerId/invoices", () => {
  it("returns the customer's invoices", async () => {
    dynamo.on(QueryCommand).resolves({ Items: [invoicedJob()] });
    const res = await request(app).get("/customers/c1/invoices");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ invoices: [invoiceJson()], nextToken: "" });
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :jobPrefix)",
      FilterExpression: "attribute_exists(#IN)",
      ExpressionAttributeNames: {
        "#PK": "PK",
        "#SK": "SK",
        "#IN": "invoice_number",
      },
      ExpressionAttributeValues: {
        ":pk": { S: "customer_c1" },
        ":jobPrefix": { S: "job_" },
      },
      Limit: 50,
    });
  });

  it("fills the page across queries and returns the key the page ended on", async () => {
    const K1 = { PK: { S: "customer_c1" }, SK: { S: "job_j1" } };
    const K2 = { PK: { S: "customer_c1" }, SK: { S: "job_j2" } };
    dynamo.on(QueryCommand).callsFake((input) => {
      const from = input.ExclusiveStartKey?.SK?.S;
      if (!from) return { Items: [invoicedJob()], LastEvaluatedKey: K1 };
      if (from === "job_j1")
        return {
          Items: [invoicedJob({ id: "j2", number: 43 })],
          LastEvaluatedKey: K2,
        };
      return { Items: [invoicedJob({ id: "j3", number: 44 })] };
    });

    const res = await request(app).get("/customers/c1/invoices?limit=2");
    expect(res.body).toEqual({
      invoices: [invoiceJson(), invoiceJson({ id: "j2", number: 43 })],
      nextToken: encode(K2),
    });
    expect(
      dynamo
        .commandCalls(QueryCommand)
        .map((c) => [c.args[0].input.ExclusiveStartKey, c.args[0].input.Limit])
    ).toEqual([
      [undefined, 2],
      [K1, 1],
      [K2, 2],
    ]);
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/customers/c1/invoices");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
  });
});

describe("POST /customers/:customerId/jobs/:jobId/invoice", () => {
  const body = { date: T0, description: "Window clean", addressId: "a1" };

  // Answers the allocator lookups: smallest free slot, highest used number, number-in-use check.
  const allocator = ({
    free,
    highest,
    inUse = false,
  }: {
    free?: number;
    highest?: number;
    inUse?: boolean;
  }) =>
    dynamo.on(QueryCommand).callsFake((input) => {
      if (input.ExpressionAttributeValues?.[":pk"]?.S === "invoice_allocator") {
        return {
          Items:
            free === undefined
              ? []
              : [
                  {
                    PK: { S: "invoice_allocator" },
                    SK: { S: `free_0000${free}` },
                    invoice_number: { N: String(free) },
                  },
                ],
        };
      }
      if (input.KeyConditionExpression?.includes("invoice_number = :n")) {
        return { Items: inUse ? [invoicedJob({ id: "j9" })] : [] };
      }
      return {
        Items:
          highest === undefined
            ? []
            : [invoicedJob({ id: "j9", number: highest })],
      };
    });

  const jobUpdate = (number: number) => ({
    Update: {
      TableName: TABLE,
      Key: JOB_KEY,
      UpdateExpression:
        "SET #ID = :description, #IN = :number, #JPIK = :jpik, #IA = :address_id, #IDT = :date",
      ExpressionAttributeNames: {
        "#IA": "invoice_address_id",
        "#ID": "invoice_description",
        "#IDT": "invoice_date",
        "#IN": "invoice_number",
        "#JPIK": "job_invoice_pk",
      },
      ExpressionAttributeValues: {
        ":description": { S: "Window clean" },
        ":number": { N: String(number) },
        ":jpik": { N: "1" },
        ":address_id": { S: "a1" },
        ":date": { N: String(T0) },
      },
      ConditionExpression: "attribute_not_exists(#IN)",
    },
  });

  const created = (number: number) => {
    const { paid: _p, ...invoice } = invoiceJson({ number });
    return { invoice };
  };

  it("takes the smallest free number and deletes its slot", async () => {
    seed(jobItem());
    allocator({ free: 7, highest: 41 });
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created(7));
    expect(dynamo.commandCalls(QueryCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: "invoice_allocator" },
        ":prefix": { S: "free_" },
      },
      Limit: 1,
      ScanIndexForward: true,
    });
    expect(
      dynamo.commandCalls(TransactWriteItemsCommand)[0].args[0].input
    ).toEqual({
      TransactItems: [
        jobUpdate(7),
        {
          Delete: {
            TableName: TABLE,
            Key: { PK: { S: "invoice_allocator" }, SK: { S: "free_00007" } },
          },
        },
      ],
    });
  });

  it("follows the highest used number when there is no free slot", async () => {
    allocator({ highest: 41 });
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send(body);
    expect(res.body).toEqual(created(42));
    expect(dynamo.commandCalls(QueryCommand)[1].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "invoice_number",
      KeyConditionExpression: "#JPIK = :one",
      ExpressionAttributeNames: { "#JPIK": "job_invoice_pk" },
      ExpressionAttributeValues: { ":one": { N: "1" } },
      Limit: 1,
      ScanIndexForward: false,
    });
    expect(
      dynamo.commandCalls(TransactWriteItemsCommand)[0].args[0].input
    ).toEqual({
      TransactItems: [jobUpdate(42)],
    });
  });

  it("uses the configured first number when no invoice exists yet", async () => {
    seed({
      PK: { S: "invoice_allocator" },
      SK: { S: "minimum_invoice_number" },
      first_invoice_number: { N: "500" },
    });
    allocator({});
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send(body);
    expect(res.body).toEqual(created(500));
    expect(
      dynamo.commandCalls(TransactWriteItemsCommand)[0].args[0].input
    ).toEqual({
      TransactItems: [jobUpdate(500)],
    });
  });

  it("saves the given first number when nothing is configured", async () => {
    allocator({});
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send({ ...body, firstInvoiceNumber: "100" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created(100));
    expect(dynamo.commandCalls(QueryCommand)[2].args[0].input).toEqual({
      TableName: TABLE,
      IndexName: "invoice_number",
      KeyConditionExpression: "#JPIK = :sk AND invoice_number = :n",
      ExpressionAttributeNames: { "#JPIK": "job_invoice_pk" },
      ExpressionAttributeValues: { ":sk": { N: "1" }, ":n": { N: "100" } },
      Limit: 1,
    });
    expect(
      dynamo.commandCalls(TransactWriteItemsCommand)[0].args[0].input
    ).toEqual({
      TransactItems: [
        jobUpdate(100),
        {
          Put: {
            TableName: TABLE,
            Item: {
              PK: { S: "invoice_allocator" },
              SK: { S: "minimum_invoice_number" },
              first_invoice_number: { N: "100" },
              created_at: { N: String(NOW) },
            },
            ConditionExpression:
              "attribute_not_exists(PK) AND attribute_not_exists(SK)",
          },
        },
      ],
    });
  });

  it.each([
    [{}, {}, "FIRST_INVOICE_NUMBER_REQUIRED"],
    [{ firstInvoiceNumber: "abc" }, {}, "INVALID_FIRST_INVOICE_NUMBER"],
    [{ firstInvoiceNumber: 0 }, {}, "INVALID_FIRST_INVOICE_NUMBER"],
    [{ firstInvoiceNumber: 100 }, { inUse: true }, "INVOICE_NUMBER_IN_USE"],
  ])("400s for first number %j (%j)", async (extra, state, error) => {
    allocator(state);
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send({ ...body, ...extra });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error });
    expect(dynamo.commandCalls(TransactWriteItemsCommand)).toHaveLength(0);
  });

  it("400s when the job already has an invoice", async () => {
    seed(invoicedJob());
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "INVOICE_ALREADY_EXISTS" });
  });

  it.each([
    ["date", "MISSING_INVOICE_DATE"],
    ["description", "MISSING_INVOICE_DESCRIPTION"],
    ["addressId", "MISSING_INVOICE_ADDRESS"],
  ])("400s without %s", async (field, error) => {
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send({ ...body, [field]: undefined });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .post("/customers/c1/jobs/j1/invoice")
      .send(body);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
  });
});

describe("PUT /customers/:customerId/jobs/:jobId/invoice", () => {
  it("updates the given fields and returns the re-read invoice", async () => {
    seed(invoicedJob());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice")
      .send({ description: "Updated", addressId: "a2", date: 5 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ invoice: invoiceJson() });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: JOB_KEY,
      UpdateExpression: "SET #DESC = :desc, #AID = :aid, #ID = :date",
      ExpressionAttributeNames: {
        "#DESC": "invoice_description",
        "#AID": "invoice_address_id",
        "#ID": "invoice_date",
      },
      ExpressionAttributeValues: {
        ":desc": { S: "Updated" },
        ":aid": { S: "a2" },
        ":date": { N: "5" },
      },
    });
    expect(dynamo.commandCalls(GetItemCommand)).toHaveLength(2);
  });

  it("returns the invoice untouched without changes", async () => {
    seed(invoicedJob());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice")
      .send({});
    expect(res.body).toEqual({ invoice: invoiceJson() });
    expect(dynamo.commandCalls(UpdateItemCommand)).toHaveLength(0);
  });

  it("404s without an invoice", async () => {
    seed(jobItem());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice")
      .send({ description: "x" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "INVOICE_NOT_FOUND" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice")
      .send({ description: "x" });
    expect(res.status).toBe(403);
  });
});

describe("DELETE /customers/:customerId/jobs/:jobId/invoice", () => {
  it("removes the invoice fields and frees its number", async () => {
    seed(invoicedJob());
    const res = await request(app).delete("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "INVOICE_DELETED" });
    expect(
      dynamo.commandCalls(TransactWriteItemsCommand)[0].args[0].input
    ).toEqual({
      TransactItems: [
        {
          Update: {
            TableName: TABLE,
            Key: JOB_KEY,
            ExpressionAttributeNames: {
              "#IA": "invoice_address_id",
              "#ID": "invoice_description",
              "#IDT": "invoice_date",
              "#IN": "invoice_number",
              "#JPIK": "job_invoice_pk",
            },
            UpdateExpression: "REMOVE #IA, #ID, #IN, #JPIK, #IDT",
          },
        },
        {
          Put: {
            TableName: TABLE,
            Item: {
              PK: { S: "invoice_allocator" },
              SK: { S: "free_00042" },
              invoice_number: { N: "42" },
            },
          },
        },
      ],
    });
  });

  it("404s without an invoice", async () => {
    const res = await request(app).delete("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "INVOICE_NOT_FOUND" });
  });

  it("403s for non-admins", async () => {
    asUser();
    seed(invoicedJob());
    const res = await request(app).delete("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.commandCalls(TransactWriteItemsCommand)).toHaveLength(0);
  });
});

describe("GET /customers/:customerId/jobs/:jobId/invoice", () => {
  it("returns the invoice with its address to admins", async () => {
    seed(invoicedJob({}, { payment_method: { S: "cash" } }), addressItem());
    const res = await request(app).get("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      invoice: { ...invoiceJson(), paid: true, address: addressJson() },
    });
    expect(dynamo.commandCalls(GetItemCommand)).toHaveLength(2);
  });

  it("returns it to the job's assignee", async () => {
    asUser();
    seed(invoicedJob(), addressItem());
    const res = await request(app).get("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      invoice: { ...invoiceJson(), address: addressJson() },
    });
  });

  it("404s without an invoice", async () => {
    seed(jobItem());
    const res = await request(app).get("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "INVOICE_NOT_FOUND" });
  });

  it("403s for a non-admin who isn't the assignee, invoice or not", async () => {
    asUser("other-sub");
    seed(invoicedJob(), addressItem());
    const res = await request(app).get("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.commandCalls(GetItemCommand)).toHaveLength(1);
    const missing = await request(app).get("/customers/c1/jobs/j2/invoice");
    expect(missing.status).toBe(403);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/customers/c1/jobs/j1/invoice");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /customers/:customerId/jobs/:jobId/invoice/paid", () => {
  it.each([
    [true, "bank_transfer"],
    [false, "none"],
  ])("sets paid=%s as payment method %s", async (paid, method) => {
    seed(invoicedJob());
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice/paid")
      .send({ paid });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ invoice: invoiceJson() });
    expect(dynamo.commandCalls(UpdateItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: JOB_KEY,
      UpdateExpression: "SET #PM = :payment",
      ExpressionAttributeNames: { "#PM": "payment_method" },
      ExpressionAttributeValues: { ":payment": { S: method } },
    });
  });

  it("400s for a non-boolean", async () => {
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice/paid")
      .send({ paid: "yes" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "INVALID_PAID_VALUE" });
  });

  it("404s without an invoice", async () => {
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice/paid")
      .send({ paid: true });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "INVOICE_NOT_FOUND" });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/customers/c1/jobs/j1/invoice/paid")
      .send({ paid: true });
    expect(res.status).toBe(403);
  });
});
