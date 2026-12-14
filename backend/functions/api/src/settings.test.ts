import { beforeEach, describe, expect, it, vi } from "vitest";
import { GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import request from "supertest";
import {
  NOW,
  TABLE,
  app,
  asAnonymous,
  asUser,
  dynamo,
  resetMocks,
  seed,
} from "./testing";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetMocks();
});

const DEFAULTS = {
  companyName: "LOGO",
  logoUrl: "",
  companyAddressLines: ["123 Business Street", "London, UK"],
  companyPhone: "020 7000 0000",
  companyEmail: "",
  companyWebsite: "www.website.co.uk",
  bankDetails: "Bank: Barclays | Sort Code: 00-00-00 | Acc: 12345678",
  paymentInfo: "Payment due within 14 days. Thank you for your business!",
  footerNotes: "",
};

describe("GET /settings/invoice", () => {
  it("returns the stored settings, defaulting missing fields to empty", async () => {
    seed({
      PK: { S: "settings" },
      SK: { S: "invoice" },
      company_name: { S: "Shiny" },
      company_address_lines: { L: [{ S: "1 St" }, { S: "" }, { S: "London" }] },
      bank_details: { S: "Bank X" },
    });
    const res = await request(app).get("/settings/invoice");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      settings: {
        companyName: "Shiny",
        logoUrl: "",
        companyAddressLines: ["1 St", "London"],
        companyPhone: "",
        companyEmail: "",
        companyWebsite: "",
        bankDetails: "Bank X",
        paymentInfo: "",
        footerNotes: "",
      },
    });
    expect(dynamo.commandCalls(GetItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Key: { PK: { S: "settings" }, SK: { S: "invoice" } },
    });
  });

  it("returns the defaults when nothing is stored", async () => {
    const res = await request(app).get("/settings/invoice");
    expect(res.body).toEqual({ settings: DEFAULTS });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app).get("/settings/invoice");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "User unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });

  it("401s without a caller", async () => {
    asAnonymous();
    const res = await request(app).get("/settings/invoice");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Unauthorized" });
    expect(dynamo.calls()).toHaveLength(0);
  });
});

describe("PUT /settings/invoice", () => {
  it("stores the body merged over the defaults", async () => {
    const res = await request(app)
      .put("/settings/invoice")
      .send({
        companyName: "Shiny",
        companyAddressLines: ["1 St"],
        extra: "kept",
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      settings: {
        ...DEFAULTS,
        companyName: "Shiny",
        companyAddressLines: ["1 St"],
        extra: "kept",
      },
    });
    expect(dynamo.commandCalls(PutItemCommand)[0].args[0].input).toEqual({
      TableName: TABLE,
      Item: {
        PK: { S: "settings" },
        SK: { S: "invoice" },
        company_name: { S: "Shiny" },
        logo_url: { S: "" },
        company_address_lines: { L: [{ S: "1 St" }] },
        company_phone: { S: DEFAULTS.companyPhone },
        company_email: { S: "" },
        company_website: { S: DEFAULTS.companyWebsite },
        bank_details: { S: DEFAULTS.bankDetails },
        payment_info: { S: DEFAULTS.paymentInfo },
        footer_notes: { S: "" },
      },
    });
  });

  it("403s for non-admins", async () => {
    asUser();
    const res = await request(app)
      .put("/settings/invoice")
      .send({ companyName: "x" });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "UNAUTHORIZED" });
    expect(dynamo.commandCalls(PutItemCommand)).toHaveLength(0);
  });
});
