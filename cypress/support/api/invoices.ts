import type { Invoice } from "../../../src/types/types";

import { CUSTOMER_ID } from "../../fixtures/customers";

import { FIRST_INVOICE, SECOND_INVOICE } from "../../fixtures/invoices";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockInvoicesOptions = MockOptions & {
  invoices?: Invoice[];
  nextToken?: string;
  query?: Record<string, string>;
  body?: object;
};

export const mockInvoices = (
  customerId = CUSTOMER_ID,
  {
    invoices = [FIRST_INVOICE, SECOND_INVOICE].map((invoice) => ({
      ...invoice,
      customerId,
    })),
    nextToken,
    query,
    statusCode = 200,
    delay = 0,
    alias = "getInvoices",
    error = "Unable to load invoices",
    body,
  }: MockInvoicesOptions = {}
) =>
  mockApi({
    method: "GET",
    pathname: `/customers/${customerId}/invoices`,
    query,
    statusCode,
    delay,
    alias,
    body:
      body ??
      (isSuccessfulResponse(statusCode)
        ? {
            invoices,
            ...(nextToken !== undefined ? { nextToken } : {}),
          }
        : { error }),
  });
