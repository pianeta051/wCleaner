import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryCommand } from "@aws-sdk/client-dynamodb";
import request from "supertest";
import {
  NOW,
  TABLE,
  app,
  asUser,
  dynamo,
  jobItem,
  resetMocks,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

const START = Date.UTC(2026, 0, 1);
const END = Date.UTC(2026, 0, 31, 23, 59, 59, 999);
const PAID = "(#PM <> :none) AND (begins_with(#SK, :sk))";
const UNPAID = "(#PM = :none) AND (begins_with(#SK, :sk))";

describe("GET /billing/summary", () => {
  it("sums paid and unpaid job prices across every page", async () => {
    const K1 = { PK: { S: "customer_c1" }, SK: { S: "job_j3" } };
    dynamo.on(QueryCommand).callsFake((input) => {
      if (input.FilterExpression === PAID) {
        return {
          Items: [jobItem({ price: 50 }), jobItem({ id: "j2", price: 25.5 })],
        };
      }
      return input.ExclusiveStartKey
        ? { Items: [jobItem({ id: "j4", price: 5 })] }
        : { Items: [jobItem({ id: "j3", price: 10 })], LastEvaluatedKey: K1 };
    });

    const res = await request(app).get(
      "/billing/summary?start=2026-01-01&end=2026-01-31"
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ totalPaidJobs: 75.5, totalUnpaidJobs: 15 });

    const inputs = dynamo
      .commandCalls(QueryCommand)
      .map((c) => c.args[0].input);
    expect(inputs.find((i) => i.FilterExpression === PAID)).toEqual({
      TableName: TABLE,
      IndexName: "job_start_time",
      ScanIndexForward: true,
      ExpressionAttributeNames: {
        "#SK": "SK",
        "#JSTPK": "job_start_time_pk",
        "#PM": "payment_method",
        "#S": "start",
      },
      ExpressionAttributeValues: {
        ":sk": { S: "job_" },
        ":aggregator": { N: "1" },
        ":none": { S: "none" },
        ":start": { N: String(START) },
        ":end": { N: String(END) },
      },
      FilterExpression: PAID,
      KeyConditionExpression:
        "#JSTPK = :aggregator AND #S BETWEEN :start AND :end",
    });
    const unpaid = inputs.filter((i) => i.FilterExpression === UNPAID);
    expect(unpaid).toHaveLength(2);
    expect(unpaid[1].ExclusiveStartKey).toEqual(K1);
  });

  it("400s without start or end", async () => {
    const res = await request(app).get("/billing/summary?start=2026-01-01");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Start and end are required" });
  });

  it.each([["start=nope&end=2026-01-31"], ["start=2026-02-01&end=2026-01-31"]])(
    "400s for an invalid range (%s)",
    async (query) => {
      const res = await request(app).get(`/billing/summary?${query}`);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Invalid date range" });
    }
  );

  it("403s for non-admins, after validating the range", async () => {
    asUser();
    const res = await request(app).get(
      "/billing/summary?start=2026-01-01&end=2026-01-31"
    );
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "Admin access required" });
    expect(dynamo.commandCalls(QueryCommand)).toHaveLength(0);
  });
});
