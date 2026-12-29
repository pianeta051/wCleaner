import {
  ConditionalCheckFailedException,
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  UpdateItemCommand,
  type QueryCommandInput,
} from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";
import dayjs from "dayjs";
import { getCommissionPercentage } from "../authentication";
import { BadRequestError, ConflictError, NotFoundError } from "../errors";
import type {
  CleaningAddress,
  Customer,
  CustomerJobFilters,
  Item,
  JobChanges,
  JobFilters,
  JobInput,
  JobItem,
} from "../types";
import {
  batchGetAddresses,
  batchGetCustomersByIds,
  toCustomerAndAddressIds,
  type CustomerAndAddressRef,
} from "./batch";
import {
  CUSTOMER_JOB_PAGE_SIZE,
  dynamoClient,
  PAGE_SIZE,
  tableName,
  type Paginated,
} from "./client";
import { getCustomerById } from "./customers";
import { customerPk, JOB_SK_PREFIX, jobSk } from "./keys";
import { readAll, readPage, type SendPage } from "./paginate";

// A completed job from before commission tracking keeps zero even after reopening.
const firstCommission = async (
  status: string | undefined,
  assignedTo: string | undefined,
  current?: Item
): Promise<Item> => {
  if (current?.commission_percentage || current?.commission_user_sub) return {};

  const historical = current?.status?.S === "completed";
  if (!historical && status !== "completed") return {};

  const sub = historical ? current?.assigned_to?.S : assignedTo;
  if (!sub) throw new Error("Missing job assignee");
  const rate = historical ? "0" : await getCommissionPercentage(sub);
  return {
    commission_percentage: { N: rate },
    commission_user_sub: { S: sub },
  };
};

// Save both fields with the status, without overwriting a concurrent completion.
const prepareCommissionUpdate = async (
  current: Item,
  changes: JobChanges,
  updates: string[],
  values: Item
) => {
  const previous = current.assigned_to?.S;
  const commission = await firstCommission(
    changes.status,
    changes.assignedTo || previous,
    current
  );
  for (const [field, value] of Object.entries(commission)) {
    updates.push(`${field} = if_not_exists(${field}, :${field})`);
    values[`:${field}`] = value;
  }

  // Reject stale edits if another request changed the assignee after authorization.
  if (!previous) {
    return "attribute_exists(PK) AND attribute_not_exists(assigned_to)";
  }
  values[":previousAssignee"] = { S: previous };
  return "attribute_exists(PK) AND assigned_to = :previousAssignee";
};

export const addCustomerJob = async (
  customerId: string,
  job: JobInput,
  assignedTo: string | undefined
) => {
  if (!(await getCustomerById(customerId))) {
    throw new NotFoundError("CUSTOMER_NOT_FOUND");
  }

  const jobId = randomUUID();
  await dynamoClient.send(
    new PutItemCommand({
      TableName: tableName(),
      Item: {
        PK: { S: customerPk(customerId) },
        SK: { S: jobSk(jobId) },
        assigned_to: { S: assignedTo! },
        ...(await firstCommission(job.status, assignedTo)),
        start: { N: job.start.toString() },
        end: { N: job.end.toString() },
        price: { N: job.price!.toString() },
        job_start_time_pk: { N: "1" },
        job_type_id: { S: job.jobTypeId! },
        address_id: { S: job.addressId! },
        status: { S: job.status || "pending" },
        payment_method: { S: job.paymentMethod || "none" },
      },
    })
  );

  return { ...job, id: jobId, assignedTo: { sub: assignedTo } };
};

export const getJobItem = async (
  customerId: string,
  jobId: string
): Promise<Item> => {
  const job = await dynamoClient.send(
    new GetItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: jobSk(jobId) },
      },
    })
  );

  if (!job.Item) {
    throw new NotFoundError("JOB_NOT_FOUND");
  }
  return job.Item;
};

export const getJob = async (
  customerId: string,
  jobId: string
): Promise<JobItem> => {
  const [job, customer] = await Promise.all([
    getJobItem(customerId, jobId),
    getCustomerById(customerId),
  ]);
  return Object.assign({}, job, { customer });
};

// Round each paid job separately. Keep decimal rates exact at half-penny boundaries.
export const commissionPence = (job: Item): number => {
  const payment = job.payment_method?.S;
  const rate = job.commission_percentage?.N;
  if (
    job.status?.S !== "completed" ||
    !payment ||
    payment === "none" ||
    !rate
  ) {
    return 0;
  }

  const pricePence = Math.round(Number(job.price?.N ?? 0) * 100);
  if (!Number.isSafeInteger(pricePence) || pricePence <= 0) return 0;
  if (!(Number(rate) > 0 && Number(rate) <= 100)) return 0;

  const [decimal, exponent = "0"] = rate.toLowerCase().split("e");
  const [whole, fraction = ""] = decimal.split(".");
  const digits = BigInt(whole + fraction);
  const scale = fraction.length - Number(exponent) + 2;
  const divisor = 10n ** BigInt(scale);
  return Number((BigInt(pricePence) * digits + divisor / 2n) / divisor);
};

const calendarResults = (items: Item[], userSub: string) => {
  const myEarningsPence = items.reduce((total, job) => {
    if (job.commission_user_sub?.S !== userSub) return total;
    return total + commissionPence(job);
  }, 0);

  // A previous beneficiary may see the total, never the reassigned job or customer.
  return {
    items: items.filter((job) => job.assigned_to?.S === userSub),
    myEarningsPence,
  };
};

export const getJobs = async (
  filters: JobFilters,
  order: string | undefined,
  exclusiveStartKey: Item | undefined,
  paginate: boolean
): Promise<Paginated & { myEarningsPence?: number }> => {
  const { start, end, assignedTo, isPaid } = filters;
  const includeEarnings =
    !paginate &&
    start !== undefined &&
    end !== undefined &&
    isPaid === undefined;
  const DEFAULT_FILTER_EXPRESSION = "begins_with(#SK, :sk)";
  const names: Record<string, string> = {
    "#SK": "SK",
    "#JSTPK": "job_start_time_pk",
  };
  const values: Item = {
    ":sk": { S: JOB_SK_PREFIX },
    ":aggregator": { N: "1" },
  };
  const params: QueryCommandInput = {
    TableName: tableName(),
    IndexName: "job_start_time",
    ScanIndexForward: order !== "desc",
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    FilterExpression: DEFAULT_FILTER_EXPRESSION,
    KeyConditionExpression: "#JSTPK = :aggregator",
  };

  const filterExpressions: string[] = [];

  if (isPaid !== undefined) {
    names["#PM"] = "payment_method";
    values[":none"] = { S: "none" };
    if (isPaid) {
      filterExpressions.push("#PM <> :none");
    } else {
      filterExpressions.push("#PM = :none");
    }
  }

  if (assignedTo) {
    names["#AT"] = "assigned_to";
    values[":assigned_to"] = { S: assignedTo };
    filterExpressions.push(
      includeEarnings
        ? "#AT = :assigned_to OR commission_user_sub = :assigned_to"
        : "#AT = :assigned_to"
    );
  }

  if (start && end) {
    names["#S"] = "start";
    values[":start"] = { N: start.toString() };
    values[":end"] = { N: end.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S BETWEEN :start AND :end`;
  } else if (start) {
    names["#S"] = "start";
    values[":start"] = { N: start.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S >= :start`;
  } else if (end) {
    names["#S"] = "start";
    values[":end"] = { N: end.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S <= :end`;
  }

  if (filterExpressions.length) {
    params.FilterExpression = [...filterExpressions, DEFAULT_FILTER_EXPRESSION]
      .map((e) => `(${e})`)
      .join(" AND ");
  }

  const send: SendPage = (page) =>
    dynamoClient.send(new QueryCommand({ ...params, ...page }));

  if (!paginate) {
    const items = await readAll(send);
    return assignedTo && includeEarnings
      ? calendarResults(items, assignedTo)
      : { items };
  }

  return readPage(send, { startKey: exclusiveStartKey, limit: PAGE_SIZE });
};

export const getOverdueJobs = async (
  assignedTo: string | undefined
): Promise<Item[]> => {
  const todayStart = dayjs().startOf("day").valueOf();

  const params: QueryCommandInput = {
    TableName: tableName(),
    IndexName: "job_start_time",
    ScanIndexForward: false,

    KeyConditionExpression: "#JSTPK = :aggregator AND #START < :todayStart",

    FilterExpression:
      "begins_with(#SK, :jobPrefix) AND " +
      "(#STATUS = :pending OR attribute_not_exists(#STATUS))" +
      (assignedTo ? " AND #AT = :assignedTo" : ""),

    ExpressionAttributeNames: {
      "#JSTPK": "job_start_time_pk",
      "#START": "start",
      "#SK": "SK",
      "#STATUS": "status",
      ...(assignedTo ? { "#AT": "assigned_to" } : {}),
    },

    ExpressionAttributeValues: {
      ":aggregator": { N: "1" },
      ":todayStart": { N: todayStart.toString() },
      ":jobPrefix": { S: JOB_SK_PREFIX },
      ":pending": { S: "pending" },
      ...(assignedTo ? { ":assignedTo": { S: assignedTo } } : {}),
    },
  };

  return readAll((page) =>
    dynamoClient.send(new QueryCommand({ ...params, ...page }))
  );
};

export const getJobCustomers = async <T extends { customerId?: string }>(
  jobs: T[]
): Promise<Record<string, Customer>> => {
  const customerIds = Array.from(
    new Set(
      jobs.map((j) => j.customerId).filter((id): id is string => Boolean(id))
    )
  );

  return batchGetCustomersByIds(customerIds);
};

export const getAddressesForJobs = async <T extends CustomerAndAddressRef>(
  jobs: T[]
): Promise<Record<string, CleaningAddress>> =>
  batchGetAddresses(toCustomerAndAddressIds(jobs));

export const getCustomerJobs = async (
  customerId: string,
  filters: CustomerJobFilters,
  order: string | undefined,
  exclusiveStartKey: Item | undefined,
  // Routes pass the raw query string; JS arithmetic coerced it, Number() keeps that.
  limit: number | string = CUSTOMER_JOB_PAGE_SIZE
): Promise<{ items: Item[]; lastEvaluatedKey: Item | undefined }> => {
  const { start, end, assignedTo, jobTypeId, addressId, minPrice, maxPrice } =
    filters;
  const DEFAULT_FILTER_EXPRESSION = "#PK = :pk AND begins_with(#SK, :sk)";

  const names: Record<string, string> = {
    "#PK": "PK",
    "#SK": "SK",
    "#JSTPK": "job_start_time_pk",
  };
  const values: Item = {
    ":pk": { S: customerPk(customerId) },
    ":sk": { S: JOB_SK_PREFIX },
    ":aggregator": { N: "1" },
  };
  const params: QueryCommandInput = {
    TableName: tableName(),
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    IndexName: "job_start_time",
    KeyConditionExpression: "#JSTPK = :aggregator",
    FilterExpression: DEFAULT_FILTER_EXPRESSION,
    ScanIndexForward: order === "asc",
  };

  const filterExpressions: string[] = [];

  if (assignedTo) {
    names["#AT"] = "assigned_to";
    values[":assigned_to"] = { S: assignedTo };
    filterExpressions.push("#AT = :assigned_to");
  }
  if (jobTypeId) {
    names["#JT"] = "job_type_id";
    values[":job_type_id"] = { S: jobTypeId };
    filterExpressions.push("#JT = :job_type_id");
  }
  if (addressId) {
    names["#AID"] = "address_id";
    values[":address_id"] = { S: addressId };
    filterExpressions.push("#AID = :address_id");
  }

  if (minPrice !== undefined && maxPrice !== undefined) {
    names["#P"] = "price";
    values[":min_price"] = { N: minPrice.toString() };
    values[":max_price"] = { N: maxPrice.toString() };
    filterExpressions.push("#P BETWEEN :min_price AND :max_price");
  } else if (minPrice !== undefined) {
    names["#P"] = "price";
    values[":min_price"] = { N: minPrice.toString() };
    filterExpressions.push("#P >= :min_price");
  } else if (maxPrice !== undefined) {
    names["#P"] = "price";
    values[":max_price"] = { N: maxPrice.toString() };
    filterExpressions.push("#P <= :max_price");
  }

  if (start && end) {
    names["#S"] = "start";
    values[":start"] = { N: start.toString() };
    values[":end"] = { N: end.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S BETWEEN :start AND :end`;
  } else if (start) {
    names["#S"] = "start";
    values[":start"] = { N: start.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S >= :start`;
  } else if (end) {
    names["#S"] = "start";
    values[":end"] = { N: end.toString() };
    params.KeyConditionExpression = `${params.KeyConditionExpression} AND #S <= :end`;
  }

  if (filterExpressions.length) {
    params.FilterExpression = [...filterExpressions, DEFAULT_FILTER_EXPRESSION]
      .map((e) => `(${e})`)
      .join(" AND ");
  }

  const { items, lastEvaluatedKey } = await readPage(
    (page) => dynamoClient.send(new QueryCommand({ ...params, ...page })),
    { startKey: exclusiveStartKey, limit: Number(limit) }
  );

  return {
    items: items.map((job) => ({
      ...job,
      status: job.status ?? { S: "pending" },
      payment_method: job.payment_method ?? { S: "none" },
    })),
    lastEvaluatedKey,
  };
};

export const editJobFromCustomer = async (
  customerId: string,
  jobId: string,
  updatedJob: JobChanges,
  current: Item
): Promise<JobChanges> => {
  const names: Record<string, string> = {};
  const values: Item = {};
  const updates: string[] = [];

  if (updatedJob.start) {
    updates.push("#ST = :start");
    values[":start"] = { N: updatedJob.start.toString() };
    names["#ST"] = "start";
  }

  if (updatedJob.end) {
    updates.push("#ET = :end");
    values[":end"] = { N: updatedJob.end.toString() };
    names["#ET"] = "end";
  }

  if (updatedJob.price) {
    updates.push("#P = :price");
    values[":price"] = { N: updatedJob.price.toString() };
    names["#P"] = "price";
  }

  if (updatedJob.assignedTo) {
    updates.push("#A = :assigned_to");
    values[":assigned_to"] = { S: updatedJob.assignedTo };
    names["#A"] = "assigned_to";
  }

  if (updatedJob.jobTypeId) {
    updates.push("#JT = :job_type_id");
    values[":job_type_id"] = { S: updatedJob.jobTypeId };
    names["#JT"] = "job_type_id";
  }

  if (updatedJob.addressId) {
    updates.push("#AD = :address_id");
    values[":address_id"] = { S: updatedJob.addressId };
    names["#AD"] = "address_id";
  }

  if (updatedJob.status) {
    updates.push("#STT = :status");
    values[":status"] = { S: updatedJob.status };
    names["#STT"] = "status";
  }

  if (updatedJob.paymentMethod) {
    updates.push("#PM = :payment_method");
    values[":payment_method"] = { S: updatedJob.paymentMethod };
    names["#PM"] = "payment_method";
  }

  const condition = await prepareCommissionUpdate(
    current,
    updatedJob,
    updates,
    values
  );
  try {
    await dynamoClient.send(
      new UpdateItemCommand({
        TableName: tableName(),
        Key: {
          PK: { S: customerPk(customerId) },
          SK: { S: jobSk(jobId) },
        },
        UpdateExpression: "SET " + updates.join(", "),
        ConditionExpression: condition,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      })
    );
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      if (error.Item) throw new ConflictError("JOB_ASSIGNEE_CHANGED");
      throw new NotFoundError("JOB_NOT_FOUND");
    }
    throw error;
  }
  return updatedJob;
};

export const updateJobStatus = async (
  customerId: string,
  jobId: string,
  status: string,
  current: Item
): Promise<void> => {
  if (!customerId || !jobId) {
    throw new BadRequestError("INVALID_JOB");
  }
  await editJobFromCustomer(customerId, jobId, { status }, current);
};

export const deleteJobFromCustomer = async (
  customerId: string,
  jobId: string
): Promise<void> => {
  await dynamoClient.send(
    new DeleteItemCommand({
      TableName: tableName(),
      Key: {
        PK: { S: customerPk(customerId) },
        SK: { S: jobSk(jobId) },
      },
    })
  );
};
