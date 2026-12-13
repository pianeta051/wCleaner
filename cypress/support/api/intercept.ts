import type { RouteMatcher, StaticResponse } from "cypress/types/net-stubbing";

import { TEST_HOSTNAME, CORS_HEADERS } from "../constants";

type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "OPTIONS"
  | "HEAD";

export type ApiMockOptions = {
  method?: HttpMethod;
  pathname: string;
  query?: Record<string, string>;
  statusCode?: number;
  body?: StaticResponse["body"];
  delay?: number;
  headers?: Record<string, string>;
  alias: string;
};

// Register this before any endpoint-specific mocks.
export const setupApiMocks = () => {
  cy.intercept(
    {
      hostname: TEST_HOSTNAME,
    },
    (request) => {
      throw new Error(`Unexpected request: ${request.method} ${request.url}`);
    }
  );

  cy.intercept(
    {
      method: "OPTIONS",
      hostname: TEST_HOSTNAME,
    },
    {
      statusCode: 204,
      headers: CORS_HEADERS,
    }
  );
};

export const mockApi = ({
  method = "GET",
  pathname,
  query,
  statusCode = 200,
  body,
  delay = 0,
  headers,
  alias,
}: ApiMockOptions) => {
  const routeMatcher: RouteMatcher = {
    method,
    hostname: TEST_HOSTNAME,
    pathname,
    ...(query ? { query } : {}),
  };

  const response: StaticResponse = {
    statusCode,
    delay,
    headers: {
      ...CORS_HEADERS,
      ...headers,
    },
    ...(body !== undefined ? { body } : {}),
  };

  return cy.intercept(routeMatcher, response).as(alias);
};
