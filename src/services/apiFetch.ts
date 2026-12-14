import { authClient } from "./auth";

export type QueryParams = {
  [param: string]: string | undefined | number | boolean;
};

const readBody = async (res: Response): Promise<Record<string, unknown>> => {
  try {
    return await res.json();
  } catch {
    return {};
  }
};

// Errors keep the shape of Amplify's REST errors, which the services inspect.
export const createApiFetch =
  (baseUrl: string) =>
  async (
    method: string,
    path: string,
    { queryParams, body }: { queryParams?: QueryParams; body?: unknown } = {}
  ) => {
    const url = new URL(path, baseUrl);
    for (const [key, value] of Object.entries(queryParams ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const token = await authClient.getAccessToken().catch(() => null);
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      throw { response: { status: res.status, data: await readBody(res) } };
    }
    return res.json();
  };
