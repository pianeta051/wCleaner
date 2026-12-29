import { InvoiceFormValues } from "../components/InvoiceForm/InvoiceForm";

export type EarningsTotals = {
  revenuePence: number;
  collectedPence: number;
  outstandingPence: number;
  workerEarningsPence: number;
  netEarningsPence: number;
};

export type WorkerEarningsRow = EarningsTotals & {
  userSub: string;
  name: string;
};

export type FinancialSummaryData = EarningsTotals & {
  workers: WorkerEarningsRow[];
};

export type BillingSummary = {
  totalPaidJobs: number;
  totalUnpaidJobs: number;
  financialSummary?: FinancialSummaryData;
};

export type BillingFilters = {
  start: string;
  end: string;
};
export type CompanySettings = {
  name: string;
  address: string;
  postalCode: string;
  phone: string;
  website: string;
  registrationNumber: string;
  bankDetails?: {
    accountName: string;
    sortCode: string;
    accountNumber: string;
  };
};

export type Customer = {
  name: string;
  address: string;
  postcode: string;
  mainTelephone?: string;
  secondTelephone?: string;
  email?: string;
  id: string;
  slug: string;
  fileUrls?: string[];
  notes?: CustomerNote[];
  cleaningAddresses?: CustomerCleaningAddress[];
};

export type CleaningFrequencyUnit = "weeks" | "months";

export type CleaningFrequency = {
  value: number;
  unit: CleaningFrequencyUnit;
};

export type CustomerCleaningAddress = {
  id: string;
  name: string;
  address: string;
  postcode: string;
  customerId: string;

  frequency?: CleaningFrequency;
  lastCleaningDate?: string;
  dueDate?: string;
};

export type CustomerNote = {
  id: string;
  title: string;
  content: string;
  author?: string;
  timestamp?: number;
  isFavourite: boolean;
  updatedAt?: number; // last edit
  updatedBy?: string; // who edited
};

export type DueCleaningAddress = CustomerCleaningAddress & {
  customerName: string;
  customerSlug: string;
  dueDate: string;
};

export type Invoice = {
  jobId: string;
  customerId?: string;
  invoiceNumber: string;
  invoiceNumberRaw?: number;
  date: number;
  description: string;
  addressId: string;
  address?: CustomerCleaningAddress;
  paid: boolean;
};

export type InvoiceWithAddress = Invoice & {
  address?: CustomerCleaningAddress;
  customer?: Pick<Customer, "id" | "slug" | "name">;
};

export type InvoiceSettings = {
  companyName: string;
  logoUrl?: string;
  logoSignedUrl?: string;
  companyAddressLines: string[];
  companyPhone: string;
  companyEmail?: string;
  companyWebsite: string;
  bankDetails: string;
  paymentInfo: string;
  footerNotes?: string;
};
export type RawInvoiceResponse = {
  invoice: {
    invoice_number: { N: string };
    date: { S: string };
    description: { S: string };
    generated_at: { S: string };
  };
};
export type JobAssignation = {
  sub: string;
  name?: string;
  email: string;
  color?: string;
};

export type JobStatus = "pending" | "completed" | "cancelled";

export type Job = {
  customerId: string;
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  customer?: Customer;
  assignedTo?: JobAssignation;
  jobTypeId?: string;
  jobTypeName?: string;
  addressId?: string;
  address?: string;
  postcode?: string;
  status?: JobStatus;
  paymentMethod?: "cash" | "bank_transfer" | "paypal" | "cheque" | "none";

  invoiceNumber?: string;
  invoiceGeneratedAt?: number;
  invoiceDate?: number;
  invoiceDescription?: string;
};

export type JobFilters = {
  start?: string;
  end?: string;
  assignedTo?: string;
  jobTypeId?: string;
  addressId?: string;
  minPrice?: number;
  maxPrice?: number;
  isPaid?: boolean;
};

export type JobsPaginationArguments = {
  nextToken?: string;
  paginate?: boolean;
};

export type JobType = {
  id: string;
  name: string;
  color: string;
};

export type GenerateInvoiceValues = InvoiceFormValues & {
  invoiceNumber?: string;
  firstInvoiceNumber?: number;
};
