import type { Invoice } from "../../src/types/types";

import { CUSTOMER_ID } from "./customers";

import { FIRST_ADDRESS, SECOND_ADDRESS } from "./addresses";

import { FIRST_JOB_ID, SECOND_JOB_ID, THIRD_JOB_ID } from "./jobs";

export const createTestInvoice = (
  overrides: Partial<Invoice> = {}
): Invoice => ({
  jobId: FIRST_JOB_ID,
  customerId: CUSTOMER_ID,

  invoiceNumber: "INV-001",
  invoiceNumberRaw: 1,

  date: Date.UTC(2025, 5, 15),

  description: "Window cleaning service",

  addressId: FIRST_ADDRESS.id,
  address: { ...FIRST_ADDRESS },

  paid: false,

  ...overrides,
});

export const FIRST_INVOICE = createTestInvoice();

export const SECOND_INVOICE = createTestInvoice({
  jobId: SECOND_JOB_ID,

  invoiceNumber: "INV-002",
  invoiceNumberRaw: 2,

  date: Date.UTC(2025, 5, 16),

  description: "Gutter cleaning service",

  addressId: SECOND_ADDRESS.id,
  address: { ...SECOND_ADDRESS },

  paid: true,
});

export const THIRD_INVOICE = createTestInvoice({
  jobId: THIRD_JOB_ID,

  invoiceNumber: "INV-003",
  invoiceNumberRaw: 3,

  date: Date.UTC(2025, 5, 17),

  paid: false,
});

export const INVOICES: Invoice[] = [
  FIRST_INVOICE,
  SECOND_INVOICE,
  THIRD_INVOICE,
];
