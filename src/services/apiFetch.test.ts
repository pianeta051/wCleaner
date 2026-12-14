import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiFetch } from "./apiFetch";

const { getAccessToken } = vi.hoisted(() => ({
  getAccessToken: vi.fn<() => Promise<string | null>>(),
}));
vi.mock("./auth", () => ({ authClient: { getAccessToken } }));

const apiFetch = createApiFetch("https://api.example.com/");
const fetchMock = vi.fn<typeof fetch>();

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  getAccessToken.mockResolvedValue("token");
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("createApiFetch", () => {
  it("sends the access token, the query params and the JSON body", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }));

    const result = await apiFetch("POST", "/customers", {
      queryParams: { limit: 10, skip: undefined },
      body: { name: "Ann" },
    });

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.example.com/customers?limit=10");
    expect(init).toEqual({
      method: "POST",
      headers: {
        Authorization: "Bearer token",
        "Content-Type": "application/json",
      },
      body: '{"name":"Ann"}',
    });
  });

  it("sends no Authorization header without a session", async () => {
    getAccessToken.mockResolvedValue(null);
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await apiFetch("GET", "/job-types");

    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({});
  });

  it("throws the status and the whole error body", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, { message: "User is the last admin" })
    );

    await expect(apiFetch("POST", "/removeUserFromGroup")).rejects.toEqual({
      response: { status: 400, data: { message: "User is the last admin" } },
    });
  });

  it("throws an empty body when the error isn't JSON", async () => {
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));

    await expect(apiFetch("GET", "/jobs")).rejects.toEqual({
      response: { status: 502, data: {} },
    });
  });
});
