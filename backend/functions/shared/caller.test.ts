import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { attachCaller, callerFromClaims, parseGroups } from "./caller";

describe("parseGroups", () => {
  it("reads the array of a decoded token", () => {
    expect(parseGroups(["Admin", "Other"])).toEqual(["Admin", "Other"]);
  });

  it("reads the flattened string of an HTTP API claim", () => {
    expect(parseGroups("[Admin Other]")).toEqual(["Admin", "Other"]);
    expect(parseGroups("[Admin, Other]")).toEqual(["Admin", "Other"]);
    expect(parseGroups("[Admin]")).toEqual(["Admin"]);
  });

  it("is empty without groups", () => {
    expect(parseGroups(undefined)).toEqual([]);
    expect(parseGroups("[]")).toEqual([]);
  });
});

describe("callerFromClaims", () => {
  it("needs a sub", () => {
    expect(callerFromClaims(undefined)).toBeUndefined();
    expect(callerFromClaims({ "cognito:groups": ["Admin"] })).toBeUndefined();
  });

  it("returns the sub and the groups", () => {
    expect(
      callerFromClaims({ sub: "abc", "cognito:groups": "[Admin]" })
    ).toEqual({ sub: "abc", groups: ["Admin"] });
  });
});

describe("attachCaller", () => {
  const appWith = (claims?: Record<string, unknown>) => {
    const app = express();
    app.use(attachCaller(async () => claims));
    app.get("/", (req, res) => {
      res.json({ caller: req.caller ?? null });
    });
    return app;
  };

  it("sets req.caller from the claims", async () => {
    const res = await request(appWith({ sub: "abc" })).get("/");
    expect(res.body).toEqual({ caller: { sub: "abc", groups: [] } });
  });

  it("leaves req.caller unset without claims", async () => {
    const res = await request(appWith()).get("/");
    expect(res.body).toEqual({ caller: null });
  });
});
