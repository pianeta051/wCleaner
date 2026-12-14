import { padInvoice } from "../utils/invoiceNumber";

export const CUSTOMER_PK_PREFIX = "customer_";
export const PROFILE_SK = "profile";
export const ADDRESS_SK_PREFIX = "address_";
export const JOB_SK_PREFIX = "job_";
export const JOB_TYPE_PK_PREFIX = "job_type_";
export const JOB_TYPE_SK = "definition";
export const SETTINGS_PK = "settings";
export const INVOICE_SETTINGS_SK = "invoice";
export const INVOICE_ALLOCATOR_PK = "invoice_allocator";
export const INVOICE_ALLOCATOR_CONFIG_SK = "minimum_invoice_number";
export const FREE_SK_PREFIX = "free_";

export const customerPk = (customerId: string) =>
  `${CUSTOMER_PK_PREFIX}${customerId}`;
export const addressSk = (addressId: string | undefined) =>
  `${ADDRESS_SK_PREFIX}${addressId}`;
export const jobSk = (jobId: string) => `${JOB_SK_PREFIX}${jobId}`;
export const jobTypePk = (jobTypeId: string) =>
  `${JOB_TYPE_PK_PREFIX}${jobTypeId}`;
export const freeNumberSk = (rawNumber: number) =>
  `${FREE_SK_PREFIX}${padInvoice(rawNumber)}`;

export const addressIdFromSk = (sk: string) =>
  sk.replace(ADDRESS_SK_PREFIX, "");
