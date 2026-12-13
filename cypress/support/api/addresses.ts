import type { CustomerCleaningAddress } from "../../../src/types/types";

import { CUSTOMER_ID } from "../../fixtures/customers";

import { createTestAddresses } from "../../fixtures/addresses";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockAddressesOptions = MockOptions & {
  addresses?: CustomerCleaningAddress[];
};

export const mockAddresses = (
  customerId = CUSTOMER_ID,
  {
    addresses = createTestAddresses(customerId),
    statusCode = 200,
    delay = 0,
    alias = "getAddresses",
    error = "Unable to load addresses",
  }: MockAddressesOptions = {}
) =>
  mockApi({
    method: "GET",
    pathname: `/customers/${customerId}/addresses`,
    statusCode,
    delay,
    alias,
    body: isSuccessfulResponse(statusCode) ? { addresses } : { error },
  });
