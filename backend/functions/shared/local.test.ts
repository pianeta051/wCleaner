import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { attachCaller } from "./caller";
import { createLocalGateway, localClaims } from "./local";

const verifier = {
  verify: async (token: string) => {
    if (token !== "good") throw new Error("invalid");
    return { sub: "abc", "cognito:groups": ["Admin"] };
  },
};

const app = express();
app.use(attachCaller(localClaims));
app.get("/me", (req, res) => {
  res.json(req.caller);
});

const gateway = createLocalGateway(app, verifier, "http://localhost:3000");

describe("local gateway", () => {
  it("answers preflight without a token", async () => {
    const res = await request(gateway).options("/me");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000"
    );
  });

  it("refuses requests without a token", async () => {
    const res = await request(gateway).get("/me");
    expect(res.status).toBe(401);
  });

  it("refuses an invalid token", async () => {
    const res = await request(gateway)
      .get("/me")
      .set("Authorization", "Bearer bad");
    expect(res.status).toBe(401);
  });

  it("passes the verified claims to the app", async () => {
    const res = await request(gateway)
      .get("/me")
      .set("Authorization", "Bearer good");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sub: "abc", groups: ["Admin"] });
  });
});
