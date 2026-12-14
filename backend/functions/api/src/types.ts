import type { AttributeValue } from "@aws-sdk/client-dynamodb";

export type Item = Record<string, AttributeValue>;

// A job item from getJob, with its customer's profile item attached.
export type JobItem = Item & { customer?: Item };

export type Frequency = { value: number; unit: string };

// DTOs returned by the mappers

export type CustomerNote = {
  id: string;
  title: string;
  content: string;
  author: string;
  timestamp: number | undefined;
  isFavourite: boolean;
  updatedAt: number | undefined;
  updatedBy: string;
};

export type Customer = {
  id: string;
  name: string;
  address: string;
  postcode: string;
  mainTelephone: string | undefined;
  secondTelephone: string | undefined;
  email: string | undefined;
  slug: string;
  fileUrls: (string | undefined)[];
  notes: CustomerNote[];
};

export type CleaningAddress = {
  id: string;
  name: string;
  address: string | undefined;
  postcode: string;
  customerId: string;
  frequency: Frequency | undefined;
  lastCleaningDate: string | undefined;
  dueDate: string | undefined;
};

export type CustomerJob = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  jobTypeId: string | undefined;
  addressId: string | undefined;
  customerId: string;
  status: string;
  paymentMethod: string;
};

export type Job = {
  id: string | undefined;
  customerId: string | undefined;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  jobTypeId: string;
  addressId: string;
  customer: Customer | undefined;
  status: string;
  paymentMethod: string;
};

export type JobAddressUpdate = {
  id: string;
  customerId: string;
  addressId: string;
  address: string | undefined;
  postcode: string;
};

export type JobType = { id: string; name: string; color: string };

export type Invoice = {
  jobId: string;
  customerId: string;
  invoiceNumber: string | undefined;
  invoiceNumberRaw: number | undefined;
  date: number;
  description: string;
  addressId: string;
  paid: boolean;
};

export type InvoiceSettings = {
  companyName: string;
  logoUrl: string;
  companyAddressLines: string[];
  companyPhone: string;
  companyEmail: string;
  companyWebsite: string;
  bankDetails: string;
  paymentInfo: string;
  footerNotes: string;
};

export type TemporalFilters = {
  start: number | undefined;
  end: number | undefined;
};

// Inputs accepted by db functions and request-body mappers

export type NewCustomer = {
  name: string;
  address: string;
  postcode: string;
  email?: string;
  mainTelephone: string;
  secondTelephone: string;
};

export type CustomerChanges = {
  name?: string;
  address?: string;
  postcode?: string;
  mainTelephone?: string;
  secondTelephone?: string;
  email?: string;
  slug?: string;
  fileUrls?: string[];
};

export type NewCleaningAddress = {
  name: string;
  address: string;
  postcode: string;
  frequency?: Frequency;
};

export type CleaningAddressChanges = NewCleaningAddress & { id: string };

export type JobTypeInput = { name: string; color: string };

export type JobRequestBody = {
  date: string;
  startTime: string;
  endTime: string;
  price?: number;
  jobTypeId?: string;
  addressId?: string;
  status?: string;
  paymentMethod?: string;
  assignedTo?: string;
};

export type JobInput = JobRequestBody & { start: number; end: number };

export type JobChanges = {
  start?: number;
  end?: number;
  price?: number;
  assignedTo?: string;
  jobTypeId?: string;
  addressId?: string;
  status?: string;
  paymentMethod?: string;
};

export type JobFilters = {
  start?: number;
  end?: number;
  assignedTo?: string;
  isPaid?: boolean;
};

export type CustomerJobFilters = {
  start?: number;
  end?: number;
  assignedTo?: string;
  jobTypeId?: string;
  addressId?: string;
  minPrice?: number;
  maxPrice?: number;
};

export type NewNote = {
  title: string;
  content: string;
  author?: string;
  timestamp?: number;
  isFavourite: boolean;
};

export type NoteChanges = {
  title: string;
  content: string;
  isFavourite: boolean;
  updatedBy?: string;
  author?: string;
};

export type CustomerFilters = {
  searchInput?: string;
  outcodeFilter?: string[];
};

export type CustomerPagination = {
  exclusiveStartKey?: Item;
  limit?: number;
  enabled?: boolean;
  firstPageOnly?: boolean;
};

export type InvoicePagination = {
  exclusiveStartKey?: Item;
  limit?: number | string;
  enabled?: boolean | string;
};

export type InvoiceSorting = { sortBy?: string; direction?: string };

export type InvoiceFilters = { from?: number; to?: number; paid?: boolean };

export type CustomerInvoicePagination = {
  exclusiveStartKey?: Item;
  limit?: number;
  enabled?: boolean;
};

export type NewInvoice = {
  date: number | string;
  description: string;
  addressId: string;
  firstInvoiceNumber?: unknown;
};

export type InvoiceChanges = {
  date?: number | string;
  description?: string;
  addressId?: string;
};

export type NextInvoiceNumber = {
  raw: number;
  freeSk?: string;
  shouldSaveFirstNumber: boolean;
};

export type CustomerAndAddressId = { customerId: string; addressId: string };
