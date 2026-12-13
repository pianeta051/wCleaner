import { customerFactory } from "../../src/factories/customers";
import type { Customer } from "../../src/types/types";

export const CUSTOMER_ID = "customer-001";

export const CUSTOMER_SLUG = "test-customer";

export const createTestCustomer = (
  overrides: Partial<Customer> = {}
): Customer =>
  customerFactory.build({
    id: CUSTOMER_ID,
    slug: CUSTOMER_SLUG,
    name: "Ada Green",
    address: "10 High Street",
    postcode: "EX13 7AA",
    email: "ada@example.com",
    mainTelephone: "07700900123",
    secondTelephone: "",
    fileUrls: [],
    ...overrides,
  });
