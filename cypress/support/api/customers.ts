import type { Customer } from "../../../src/types/types";

import {
  CUSTOMER_ID,
  CUSTOMER_SLUG,
  createTestCustomer,
} from "../../fixtures/customers";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockCustomersOptions = MockOptions & {
  customers?: Customer[];
  totalCustomers?: number;
  nextToken?: string;
  query?: Record<string, string>;
  body?: object;
};

export type MockCustomerOptions = MockOptions & {
  customer?: Customer;
  body?: object;
};

export type MockDeleteCustomerOptions = MockOptions & {
  body?: object;
};

export type MockOutcodesOptions = MockOptions & {
  outcodes?: string[];
};

// --------------------------------------------------
// List customers
// --------------------------------------------------

export const mockCustomers = ({
  customers = [
    createTestCustomer(),
    createTestCustomer({
      id: "customer-002",
      slug: "ben-river",
      name: "Ben River",
      address: "2 Market Street",
      postcode: "SW1A 1AA",
      email: "ben@example.com",
    }),
  ],
  totalCustomers = customers.length,
  nextToken,
  query,
  statusCode = 200,
  delay = 0,
  alias = "getCustomers",
  error = "Unable to load customers",
  body,
}: MockCustomersOptions = {}) =>
  mockApi({
    method: "GET",
    pathname: "/customers",
    query,
    statusCode,
    delay,
    alias,
    body:
      body ??
      (isSuccessfulResponse(statusCode)
        ? {
            customers,
            totalCustomers,
            ...(nextToken !== undefined ? { nextToken } : {}),
          }
        : { error }),
  });

// --------------------------------------------------
// Get a single customer
// --------------------------------------------------

export const mockCustomer = (
  slug = CUSTOMER_SLUG,
  {
    customer = createTestCustomer({ slug }),
    statusCode = 200,
    delay = 0,
    alias = "getCustomer",
    error = "Unable to load customer",
    body,
  }: MockCustomerOptions = {}
) =>
  mockApi({
    method: "GET",
    pathname: `/customers/${slug}`,
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { customer } : { error }),
  });

// --------------------------------------------------
// Create a customer
// --------------------------------------------------

export const mockCreateCustomer = ({
  customer = createTestCustomer(),
  statusCode = 201,
  delay = 0,
  alias = "createCustomer",
  error = "Unable to create customer",
  body,
}: MockCustomerOptions = {}) =>
  mockApi({
    method: "POST",
    pathname: "/customers",
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { customer } : { error }),
  });

// --------------------------------------------------
// Edit a customer
// --------------------------------------------------

export const mockEditCustomer = (
  customerId = CUSTOMER_ID,
  {
    customer = createTestCustomer({
      id: customerId,
    }),
    statusCode = 200,
    delay = 0,
    alias = "editCustomer",
    error = "Unable to edit customer",
    body,
  }: MockCustomerOptions = {}
) =>
  mockApi({
    method: "PUT",
    pathname: `/customers/${customerId}`,
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { customer } : { error }),
  });

// --------------------------------------------------
// Delete a customer
// --------------------------------------------------

export const mockDeleteCustomer = (
  customerId = CUSTOMER_ID,
  {
    statusCode = 200,
    delay = 0,
    alias = "deleteCustomer",
    error = "Unable to delete customer",
    body,
  }: MockDeleteCustomerOptions = {}
) =>
  mockApi({
    method: "DELETE",
    pathname: `/customers/${customerId}`,
    statusCode,
    delay,
    alias,
    body:
      statusCode === 204
        ? undefined
        : body ?? (isSuccessfulResponse(statusCode) ? {} : { error }),
  });

// --------------------------------------------------
// Get available postcode outcodes
// --------------------------------------------------

export const mockOutcodes = ({
  outcodes = ["E1", "SW1A"],
  statusCode = 200,
  delay = 0,
  alias = "getOutcodes",
  error = "Unable to load outcodes",
}: MockOutcodesOptions = {}) =>
  mockApi({
    method: "GET",
    pathname: "/outcodes",
    statusCode,
    delay,
    alias,
    body: isSuccessfulResponse(statusCode) ? { outcodes } : { error },
  });
