import dayjs from "dayjs";
import { formatInvoiceNumber } from "./utils/invoiceNumber";
import type {
  CleaningAddress,
  Customer,
  CustomerJob,
  Invoice,
  InvoiceSettings,
  Item,
  Job,
  JobAddressUpdate,
  JobInput,
  JobItem,
  JobRequestBody,
  JobType,
  JobTypeInput,
  TemporalFilters,
} from "./types";

export const mapCustomer = (customerFromDb: Item): Customer => ({
  id: customerFromDb.PK.S!.replace("customer_", ""),
  name: customerFromDb.name.S!,
  address: customerFromDb.address.S!,
  postcode: customerFromDb.postcode.S!,
  mainTelephone: customerFromDb.mainTelephone?.S,
  secondTelephone: customerFromDb.secondTelephone?.S,
  email: customerFromDb.email?.S,
  slug: customerFromDb.slug.S!,
  fileUrls: customerFromDb.fileUrls?.L?.map((f) => f.S) ?? [],
  notes:
    customerFromDb.notes?.L?.map((item) => {
      const note = item.M!;
      return {
        id: note.id?.S || "",
        title: note.title?.S || "",
        content: note.content?.S || "",
        author: note.author?.S || "",
        timestamp: note.timestamp ? Number(note.timestamp.N) : undefined,
        isFavourite: !!note?.isFavourite?.BOOL,
        updatedAt: note.updatedAt ? Number(note.updatedAt.N) : undefined,
        updatedBy: note.updatedBy?.S || "",
      };
    }) || [],
});

export const mapCleaningAddress = (
  cleaningAddressFromDb: Item
): CleaningAddress => ({
  id: cleaningAddressFromDb.SK.S!.replace("address_", ""),
  name: cleaningAddressFromDb.name.S!,
  address: cleaningAddressFromDb.address?.S,
  postcode: cleaningAddressFromDb.postcode.S!,
  customerId: cleaningAddressFromDb.PK.S!.replace("customer_", ""),
  frequency:
    cleaningAddressFromDb.frequency_value?.N &&
    cleaningAddressFromDb.frequency_unit?.S
      ? {
          value: Number(cleaningAddressFromDb.frequency_value.N),
          unit: cleaningAddressFromDb.frequency_unit.S,
        }
      : undefined,
  // Never written to address items; passing the raw AttributeValue to dayjs is preserved as-is.
  lastCleaningDate: cleaningAddressFromDb.lastCleaningDate
    ? dayjs(
        cleaningAddressFromDb.lastCleaningDate as unknown as dayjs.ConfigType
      ).format("YYYY-MM-DD")
    : undefined,
  dueDate: cleaningAddressFromDb.due_date
    ? dayjs(+cleaningAddressFromDb.due_date.N!).format("YYYY-MM-DD")
    : undefined,
});

export const mapCustomerJobs = (customerJob: Item): CustomerJob => ({
  id: customerJob.SK.S!.replace("job_", ""),
  date: dayjs(+customerJob.start.N!).format("YYYY-MM-DD"),
  startTime: dayjs(+customerJob.start.N!).format("HH:mm"),
  endTime: dayjs(+customerJob.end.N!).format("HH:mm"),
  price: +customerJob.price.N!,
  jobTypeId: customerJob.job_type_id?.S,
  addressId: customerJob.address_id?.S,
  customerId: customerJob.PK.S!.replace("customer_", ""),
  status: customerJob.status?.S || "pending",
  paymentMethod: customerJob.payment_method?.S || "none",
});

export const mapInvoice = (item: Item): Invoice => {
  const raw = item.invoice_number ? Number(item.invoice_number.N) : undefined;

  return {
    jobId: item.SK.S!.replace("job_", ""),
    customerId: item.PK.S!.replace("customer_", ""),
    invoiceNumber: raw !== undefined ? formatInvoiceNumber(raw) : "",
    invoiceNumberRaw: raw,
    date: item.invoice_date?.N ? Number(item.invoice_date.N) : 0,
    description: item.invoice_description?.S ?? "",
    addressId: item.invoice_address_id?.S ?? "",
    paid: item.payment_method?.S !== "none",
  };
};

export const mapInvoiceSettings = (
  item: Item | undefined
): InvoiceSettings => ({
  companyName: item?.company_name?.S ?? "",
  logoUrl: item?.logo_url?.S ?? "",
  companyAddressLines:
    item?.company_address_lines?.L?.map((line) => line.S).filter(
      (line): line is string => Boolean(line)
    ) ?? [],
  companyPhone: item?.company_phone?.S ?? "",
  companyEmail: item?.company_email?.S ?? "",
  companyWebsite: item?.company_website?.S ?? "",
  bankDetails: item?.bank_details?.S ?? "",
  paymentInfo: item?.payment_info?.S ?? "",
  footerNotes: item?.footer_notes?.S ?? "",
});

export const mapJob = (jobFromDb: JobItem): Job => {
  const startValue = jobFromDb.start?.N ? +jobFromDb.start.N : Date.now();
  const endValue = jobFromDb.end?.N ? +jobFromDb.end.N : startValue + 3600000;

  const start = dayjs(startValue);
  const end = dayjs(endValue);

  return {
    id: jobFromDb.SK?.S?.replace("job_", ""),
    customerId: jobFromDb.PK?.S?.replace("customer_", ""),
    date: start.format("YYYY-MM-DD"),
    startTime: start.format("HH:mm"),
    endTime: end.format("HH:mm"),
    price: jobFromDb.price?.N ? +jobFromDb.price.N : 0,
    jobTypeId: jobFromDb.job_type_id?.S || "",
    addressId: jobFromDb.address_id?.S || "",
    customer: jobFromDb.customer ? mapCustomer(jobFromDb.customer) : undefined,
    status: jobFromDb.status?.S || "pending",
    paymentMethod: jobFromDb.payment_method?.S || "none",
  };
};

export const mapJobAddressUpdate = (
  jobFromDb: Item,
  newAddress: { id: string; address?: string; postcode: string }
): JobAddressUpdate => ({
  id: jobFromDb.SK.S!.replace("job_", ""),
  customerId: jobFromDb.PK.S!.replace("customer_", ""),
  addressId: newAddress.id,
  address: newAddress.address,
  postcode: newAddress.postcode,
});

export const mapJobType = (jobTypeFromDb: Item | undefined): JobType => {
  if (!jobTypeFromDb || !jobTypeFromDb.PK || !jobTypeFromDb.name) {
    return {
      id: "",
      name: "Unknown",
      color: "#999999",
    };
  }

  return {
    id: jobTypeFromDb.PK.S!.replace("job_type_", ""),
    name: jobTypeFromDb.name.S!,
    color: jobTypeFromDb.color?.S || "#999999",
  };
};

export const mapJobFromRequestBody = (job: JobRequestBody): JobInput => ({
  ...job,
  start: +new Date(`${job.date} ${job.startTime}`),
  end: +new Date(`${job.date} ${job.endTime}`),
});

export const mapJobTypeFromRequestBody = (
  jobType: JobTypeInput
): JobTypeInput => ({
  ...jobType,
});

export const mapJobTemporalFilters = (
  start: dayjs.ConfigType,
  end: dayjs.ConfigType
): TemporalFilters => {
  const startDate = start ? dayjs(start) : null;
  const endDate = end ? dayjs(end) : null;

  return {
    start:
      startDate && startDate.isValid()
        ? startDate.startOf("day").valueOf()
        : undefined,

    end:
      endDate && endDate.isValid() ? endDate.endOf("day").valueOf() : undefined,
  };
};
