import type { CustomerCleaningAddress } from "../../src/types/types";

import { CUSTOMER_ID } from "./customers";

export const FIRST_ADDRESS_ID = "address-001";

export const SECOND_ADDRESS_ID = "address-002";

export const createTestAddress = (
  overrides: Partial<CustomerCleaningAddress> = {}
): CustomerCleaningAddress => ({
  id: FIRST_ADDRESS_ID,
  customerId: CUSTOMER_ID,
  name: "Home",
  address: "10 High Street",
  postcode: "EX13 7AA",
  ...overrides,
});

export const createTestAddresses = (
  customerId = CUSTOMER_ID
): CustomerCleaningAddress[] => [
  createTestAddress({
    customerId,
  }),

  createTestAddress({
    id: SECOND_ADDRESS_ID,
    customerId,
    name: "Office",
    address: "20 Station Road",
    postcode: "EX13 7AB",
  }),
];

export const [FIRST_ADDRESS, SECOND_ADDRESS] = createTestAddresses();

export const ADDRESSES: CustomerCleaningAddress[] = [
  FIRST_ADDRESS,
  SECOND_ADDRESS,
];
