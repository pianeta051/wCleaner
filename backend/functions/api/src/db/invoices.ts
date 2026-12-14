import {
  GetItemCommand,
  QueryCommand,
  TransactWriteItemsCommand,
  UpdateItemCommand,
  type QueryCommandInput,
  type TransactWriteItem,
} from "@aws-sdk/client-dynamodb";
import { BadRequestError, NotFoundError } from "../errors";
import { mapInvoice } from "../mappers";
import type {
  CleaningAddress,
  Customer,
  CustomerInvoicePagination,
  Invoice,
  InvoiceChanges,
  InvoiceFilters,
  InvoicePagination,
  InvoiceSorting,
  Item,
  NewInvoice,
} from "../types";
import {
  formatInvoiceNumber,
  parseInvoiceNumber,
} from "../utils/invoiceNumber";
import {
  batchGetAddresses,
  batchGetCustomersByIds,
  toCustomerAndAddressIds,
  type CustomerAndAddressRef,
} from "./batch";
import { dynamoClient, PAGE_SIZE, tableName, type Paginated } from "./client";
import { getNextInvoiceNumber, makeFreeItemKey } from "./invoiceNumbers";
import { readAll, readPage, type SendPage } from "./paginate";
import {
  customerPk,
  INVOICE_ALLOCATOR_CONFIG_SK,
  INVOICE_ALLOCATOR_PK,
  JOB_SK_PREFIX,
  jobSk,
} from "./keys";

export const getCustomersForInvoices = async <
  T extends { customerId?: string }
>(
  invoices: T[]
): Promise<Record<string, Customer>> => {
  const customerIds = Array.from(
    new Set(
      invoices
        .map((invoice) => invoice.customerId)
        .filter((id): id is string => Boolean(id))
    )
  );

  return batchGetCustomersByIds(customerIds);
};

export const getAddressesForInvoices = async <T extends CustomerAndAddressRef>(
  invoices: T[]
): Promise<Record<string, CleaningAddress>> =>
  batchGetAddresses(toCustomerAndAddressIds(invoices));

// The job's invoice (null if none) and its assignee, from one read of the job item.
export const getJobInvoice = async (
  customerId: string,
  jobId: string
): Promise<{ invoice: Invoice | null; assignedTo?: string }> => {
  const res = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        SK: { S: jobSk(jobId) },
        PK: { S: customerPk(customerId) },
      },
    })
  );

  return {
    invoice: res.Item?.invoice_number ? mapInvoice(res.Item) : null,
    assignedTo: res.Item?.assigned_to?.S,
  };
};

export const getInvoice = async (
  customerId: string,
  jobId: string
): Promise<Invoice | null> => (await getJobInvoice(customerId, jobId)).invoice;

export const getInvoices = async (
  pagination: InvoicePagination = {},
  sorting: InvoiceSorting = {},
  filters: InvoiceFilters = {}
): Promise<Paginated> => {
  const {
    exclusiveStartKey,
    limit: rawLimit = PAGE_SIZE,
    enabled: rawEnabled = true,
  } = pagination;

  const limit = Number.isNaN(Number(rawLimit)) ? PAGE_SIZE : Number(rawLimit);
  const enabled = rawEnabled === true || rawEnabled === "true";

  const { sortBy = "invoiceNumber", direction = "desc" } = sorting;
  const { from, to, paid } = filters;

  const isSortingByDate = sortBy === "invoiceDate";
  const hasFrom = from !== undefined;
  const hasTo = to !== undefined;
  const hasDateFilter = hasFrom || hasTo;

  const names: Record<string, string> = { "#JIPK": "job_invoice_pk" };
  const values: Item = { ":one": { N: "1" } };
  const params: QueryCommandInput = {
    TableName: tableName(),
    IndexName: isSortingByDate ? "invoice_date" : "invoice_number",
    KeyConditionExpression: "#JIPK = :one",
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    ScanIndexForward: direction === "asc",
  };

  const filterExpressions: string[] = [];

  if (hasDateFilter) {
    names["#d"] = "start";
  }

  if (hasFrom) {
    values[":from"] = { N: String(from) };
  }

  if (hasTo) {
    values[":to"] = { N: String(to) };
  }

  if (hasFrom && hasTo) {
    if (isSortingByDate) {
      params.KeyConditionExpression = `${params.KeyConditionExpression} AND #d BETWEEN :from AND :to`;
    } else {
      filterExpressions.push("#d BETWEEN :from AND :to");
    }
  } else if (hasFrom) {
    if (isSortingByDate) {
      params.KeyConditionExpression = `${params.KeyConditionExpression} AND #d >= :from`;
    } else {
      filterExpressions.push("#d >= :from");
    }
  } else if (hasTo) {
    if (isSortingByDate) {
      params.KeyConditionExpression = `${params.KeyConditionExpression} AND #d <= :to`;
    } else {
      filterExpressions.push("#d <= :to");
    }
  }

  if (paid !== undefined) {
    names["#PM"] = "payment_method";
    values[":none"] = { S: "none" };

    if (paid) {
      filterExpressions.push("#PM <> :none");
    } else {
      filterExpressions.push("#PM = :none");
    }
  }

  if (filterExpressions.length > 0) {
    params.FilterExpression =
      filterExpressions.length === 1
        ? filterExpressions[0]
        : filterExpressions
            .map((expression) => `(${expression})`)
            .join(" AND ");
  }

  const send: SendPage = (page) =>
    dynamoClient.send(new QueryCommand({ ...params, ...page }));

  if (!enabled) {
    return { items: await readAll(send), lastEvaluatedKey: null };
  }

  const { items, lastEvaluatedKey } = await readPage(send, {
    startKey: exclusiveStartKey,
    limit,
  });

  return { items, lastEvaluatedKey: lastEvaluatedKey ?? null };
};

export const getCustomerInvoices = async (
  customerId: string,
  pagination: CustomerInvoicePagination
): Promise<Paginated> => {
  const { exclusiveStartKey, limit = PAGE_SIZE, enabled } = pagination;

  const params: QueryCommandInput = {
    TableName: tableName(),
    KeyConditionExpression: "#PK = :pk AND begins_with(#SK, :jobPrefix)",
    FilterExpression: "attribute_exists(#IN)",
    ExpressionAttributeNames: {
      "#PK": "PK",
      "#SK": "SK",
      "#IN": "invoice_number",
    },
    ExpressionAttributeValues: {
      ":pk": { S: customerPk(customerId) },
      ":jobPrefix": { S: JOB_SK_PREFIX },
    },
  };

  const send: SendPage = (page) =>
    dynamoClient.send(new QueryCommand({ ...params, ...page }));

  if (!enabled) {
    return { items: await readAll(send), lastEvaluatedKey: null };
  }

  const { items, lastEvaluatedKey } = await readPage(send, {
    startKey: exclusiveStartKey,
    limit,
  });

  return { items, lastEvaluatedKey: lastEvaluatedKey ?? null };
};

export const createInvoice = async (
  customerId: string,
  jobId: string,
  invoiceData: NewInvoice
) => {
  if (!customerId) {
    throw new NotFoundError("CUSTOMER_NOT_FOUND");
  }

  if (!jobId) {
    throw new NotFoundError("JOB_NOT_FOUND");
  }

  if (!invoiceData?.description) {
    throw new BadRequestError("MISSING_INVOICE_DESCRIPTION");
  }

  if (!invoiceData?.addressId) {
    throw new BadRequestError("MISSING_INVOICE_ADDRESS");
  }

  if (!invoiceData?.date) {
    throw new BadRequestError("MISSING_INVOICE_DATE");
  }

  const existing = await getInvoice(customerId, jobId);

  if (existing) {
    throw new BadRequestError("INVOICE_ALREADY_EXISTS");
  }

  const {
    raw: next,
    freeSk,
    shouldSaveFirstNumber,
  } = await getNextInvoiceNumber(invoiceData.firstInvoiceNumber);

  const transactItems: TransactWriteItem[] = [
    {
      Update: {
        TableName: tableName(),
        Key: {
          PK: { S: customerPk(customerId) },
          SK: { S: jobSk(jobId) },
        },
        UpdateExpression:
          "SET #ID = :description, #IN = :number, #JPIK = :jpik, #IA = :address_id, #IDT = :date",
        ExpressionAttributeNames: {
          "#IA": "invoice_address_id",
          "#ID": "invoice_description",
          "#IDT": "invoice_date",
          "#IN": "invoice_number",
          "#JPIK": "job_invoice_pk",
        },
        ExpressionAttributeValues: {
          ":description": { S: invoiceData.description },
          ":number": { N: String(next) },
          ":jpik": { N: "1" },
          ":address_id": { S: invoiceData.addressId },
          ":date": { N: String(invoiceData.date) },
        },
        ConditionExpression: "attribute_not_exists(#IN)",
      },
    },
  ];

  if (freeSk) {
    transactItems.push({
      Delete: {
        TableName: tableName(),
        Key: {
          PK: { S: INVOICE_ALLOCATOR_PK },
          SK: { S: freeSk },
        },
      },
    });
  }

  if (shouldSaveFirstNumber) {
    transactItems.push({
      Put: {
        TableName: tableName(),
        Item: {
          PK: { S: INVOICE_ALLOCATOR_PK },
          SK: { S: INVOICE_ALLOCATOR_CONFIG_SK },
          first_invoice_number: { N: String(next) },
          created_at: { N: String(Date.now()) },
        },
        ConditionExpression:
          "attribute_not_exists(PK) AND attribute_not_exists(SK)",
      },
    });
  }

  await dynamoClient.send(
    new TransactWriteItemsCommand({ TransactItems: transactItems })
  );

  return {
    jobId,
    customerId,
    invoiceNumber: formatInvoiceNumber(next),
    invoiceNumberRaw: next,
    date: invoiceData.date,
    description: invoiceData.description,
    addressId: invoiceData.addressId,
  };
};

export const editInvoiceContent = async (
  customerId: string,
  jobId: string,
  invoiceData: InvoiceChanges
): Promise<Invoice | null> => {
  const existing = await getInvoice(customerId, jobId);

  if (!existing) {
    throw new NotFoundError("INVOICE_NOT_FOUND");
  }

  const updateExpr: string[] = [];
  const names: Record<string, string> = {};
  const values: Item = {};

  if (invoiceData.description !== undefined) {
    names["#DESC"] = "invoice_description";
    values[":desc"] = { S: invoiceData.description };
    updateExpr.push("#DESC = :desc");
  }

  if (invoiceData.addressId !== undefined) {
    names["#AID"] = "invoice_address_id";
    values[":aid"] = { S: invoiceData.addressId };
    updateExpr.push("#AID = :aid");
  }

  if (invoiceData.date !== undefined) {
    names["#ID"] = "invoice_date";
    values[":date"] = { N: String(invoiceData.date) };
    updateExpr.push("#ID = :date");
  }

  if (!updateExpr.length) {
    return existing;
  }

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: jobSk(jobId) },
      },
      UpdateExpression: `SET ${updateExpr.join(", ")}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    })
  );

  return await getInvoice(customerId, jobId);
};

export const updateInvoicePaid = async (
  customerId: string,
  jobId: string,
  paid: boolean
): Promise<Invoice | null> => {
  const existing = await getInvoice(customerId, jobId);

  if (!existing) {
    throw new NotFoundError("INVOICE_NOT_FOUND");
  }

  await dynamoClient.send(
    new UpdateItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: jobSk(jobId) },
      },
      UpdateExpression: "SET #PM = :payment",
      ExpressionAttributeNames: {
        "#PM": "payment_method",
      },
      ExpressionAttributeValues: {
        ":payment": { S: paid ? "bank_transfer" : "none" },
      },
    })
  );

  return await getInvoice(customerId, jobId);
};

export const deleteInvoice = async (
  customerId: string,
  jobId: string
): Promise<void> => {
  const existing = await getInvoice(customerId, jobId);

  if (!existing) {
    throw new NotFoundError("INVOICE_NOT_FOUND");
  }

  const raw =
    existing.invoiceNumberRaw ?? parseInvoiceNumber(existing.invoiceNumber);

  await dynamoClient.send(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Update: {
            TableName: tableName(),
            Key: {
              PK: { S: customerPk(customerId) },
              SK: { S: jobSk(jobId) },
            },
            ExpressionAttributeNames: {
              "#IA": "invoice_address_id",
              "#ID": "invoice_description",
              "#IDT": "invoice_date",
              "#IN": "invoice_number",
              "#JPIK": "job_invoice_pk",
            },
            UpdateExpression: "REMOVE #IA, #ID, #IN, #JPIK, #IDT",
          },
        },
        {
          Put: {
            TableName: tableName(),
            Item: {
              ...makeFreeItemKey(raw),
              invoice_number: { N: String(raw) },
            },
          },
        },
      ],
    })
  );
};
