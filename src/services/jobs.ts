import {
  BillingFilters,
  BillingSummary,
  EarningsTotals,
  FinancialSummaryData,
  Job,
  JobAssignation,
  JobFilters,
  JobsPaginationArguments,
  JobStatus,
  JobType,
} from "../types/types";
import { isErrorResponse } from "./error";
import { JobFormValues } from "../components/JobForm/JobForm";
import { isCustomer } from "./customers";
import { JobTypeFormValues } from "../components/JobTypeForm/JobTypeForm";
import { get, post, put, remove } from "./dataApi";

// TYPE GUARDS

const isJobAssignation = (value: unknown): value is JobAssignation => {
  if (!value) {
    // If value is null, then it's not a JobAssignation
    return false;
  }
  if (typeof value !== "object") {
    // If value is not an object, then it's not a JobAssignation
    return false;
  }
  // Trick so we get correct suggestions from VSCode
  const objectValue = value as JobAssignation;
  if (!objectValue.sub) {
    // sub is mandatory
    return false;
  }
  if (typeof objectValue.sub !== "string") {
    // sub must be of type string
    return false;
  }
  if (objectValue.name !== undefined) {
    // if it's not undefined, it must be a string
    if (typeof objectValue.name !== "string") {
      return false;
    }
  }
  if (typeof objectValue.email !== "string") {
    // email must be of type string
    return false;
  }
  return true;
};

const isJobType = (value: unknown): value is JobType => {
  if (!value) {
    return false;
  }
  if (typeof value !== "object") {
    // If value is not an object, then it's not a Job
    return false;
  }

  const jobTypeValue = value as JobType;

  if (!jobTypeValue.color) {
    return false;
  }
  if (typeof jobTypeValue.color !== "string") {
    return false;
  }
  if (typeof jobTypeValue.name !== "string") {
    return false;
  }
  if (typeof jobTypeValue.id !== "string") {
    return false;
  }
  return true;
};

const isJob = (value: unknown): value is Job => {
  if (!value) {
    // If value is null, then it's not a Job
    return false;
  }
  if (typeof value !== "object") {
    // If value is not an object, then it's not a Job
    return false;
  }
  // Trick so we get correct suggestions from VSCode
  const objectValue = value as Job;

  if (objectValue.customerId !== undefined) {
    // customerId must be of type string when it's not undefined
    if (typeof objectValue.customerId !== "string") {
      return false;
    }
  }

  if (!objectValue.id) {
    // id is mandatory
    return false;
  }
  if (typeof objectValue.id !== "string") {
    // id must be of type string
    return false;
  }

  if (!objectValue.startTime) {
    // startTime is mandatory
    return false;
  }
  if (typeof objectValue.startTime !== "string") {
    // startTime must be of type string
    return false;
  }

  if (!objectValue.date) {
    // date is mandatory
    return false;
  }
  if (typeof objectValue.date !== "string") {
    // date must be of type string
    return false;
  }

  if (!objectValue.endTime) {
    // endTime is mandatory
    return false;
  }
  if (typeof objectValue.endTime !== "string") {
    // endTime must be of type string
    return false;
  }

  if (
    typeof objectValue.price !== "number" ||
    !Number.isFinite(objectValue.price)
  ) {
    return false;
  }

  if (objectValue.customer !== undefined) {
    // if it's not undefined, it must be a valid customer
    if (!isCustomer(objectValue.customer)) {
      return false;
    }
  }

  if (objectValue.assignedTo !== undefined) {
    // if it's not undefined, it must be a valid JobAssignation
    if (!isJobAssignation(objectValue.assignedTo)) {
      return false;
    }
  }

  return true;
};

// ASYNC CALLS

export const addJob = async (
  customerId: string,
  formValues: JobFormValues
): Promise<Job> => {
  try {
    const response = await post(`/customers/${customerId}/job`, {
      ...formValues,
      date: formValues.date.format("YYYY-MM-DD"),
      startTime: formValues.startTime.format("HH:mm"),
      endTime: formValues.endTime.format("HH:mm"),
    });
    if (!isJob(response.job)) {
      throw "INTERNAL_ERROR";
    }
    return response.job;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response.status;
      if (status === 404) {
        throw "CUSTOMER_NOT_FOUND";
      }
    }
    throw "INTERNAL_ERROR";
  }
};

export const addJobType = async (
  formValues: JobTypeFormValues
): Promise<JobType> => {
  try {
    const response = await post(`/job-type`, formValues);
    if (!isJobType(response.jobType)) {
      throw "INTERNAL_ERROR";
    }
    return response.job;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response.status;
      if (status === 403) {
        throw "UNAUTHORIZED";
      }
      if (status === 400) {
        if (error.response.data?.error === "Name cannot be empty") {
          throw "NAME_CANNOT_BE_EMPTY";
        }
        if (error.response.data?.error === "Color cannot be empty") {
          throw "COLOR_CANNOT_BE_EMPTY";
        }
        if (error.response.data?.error === "Name cannot be duplicated") {
          throw "DUPLICATED_NAME";
        }
        if (error.response.data?.error === "Color cannot be duplicated") {
          throw "DUPLICATED_COLOR";
        }
      }
    }
    throw "INTERNAL_ERROR";
  }
};

export const deleteCustomerJob = async (
  customerId: string,
  jobId: string
): Promise<void> => {
  try {
    await remove(`/customers/${customerId}/job/${jobId}`);
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const deleteJobType = async (jobTypeId: string): Promise<void> => {
  try {
    await remove(`/job-type/${jobTypeId}`);
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const editCustomerJob = async (
  customerId: string,
  jobId: string,
  formValues: JobFormValues
): Promise<Job> => {
  try {
    const response = await put(`/customers/${customerId}/jobs/${jobId}`, {
      ...formValues,
      price: +formValues.price,
      date: formValues.date.format("YYYY-MM-DD"),
      startTime: formValues.startTime.format("HH:mm"),
      endTime: formValues.endTime.format("HH:mm"),
      assigned_to: formValues.assignedTo,
      invoiceDescription: formValues.invoiceDescription ?? "",
    });

    if (!isJob(response.job)) {
      throw "INTERNAL_ERROR";
    }
    return response.job;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response.status;
      if (status === 404) {
        throw "CUSTOMER_NOT_FOUND";
      }
      if (status === 401) {
        throw "UNAUTHORIZED";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

//EDITING STATUS FROM JOB
export const updateJobStatus = async (
  customerId: string,
  jobId: string,
  status: JobStatus
): Promise<void> => {
  try {
    await put(`/customers/${customerId}/jobs/${jobId}/status`, { status });
  } catch (error) {
    if (isErrorResponse(error)) {
      const statusCode = error.response.status;
      if (statusCode === 404) {
        throw "JOB_NOT_FOUND";
      }
      if (statusCode === 403 || statusCode === 400) {
        throw "UNAUTHORIZED";
      }
    }
    throw "INTERNAL_ERROR";
  }
};

export const editJobType = async (
  jobTypeId: string,
  formValues: JobTypeFormValues
): Promise<JobType> => {
  try {
    const response = await put(`/job-type/${jobTypeId}`, formValues);
    if (!isJobType(response.jobType)) {
      throw "INTERNAL_ERROR";
    }
    return response.jobType;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response.status;
      if (error.response.data?.message === "User unauthorized") {
        throw "UNAUTHORIZED";
      }
      if (status === 403) {
        throw "UNAUTHORIZED";
      }
      if (status === 400) {
        if (error.response.data?.error === "Name cannot be empty") {
          throw "NAME_CANNOT_BE_EMPTY";
        }
        if (error.response.data?.error === "Color cannot be empty") {
          throw "COLOR_CANNOT_BE_EMPTY";
        }
        if (error.response.data?.error === "Name cannot be duplicated") {
          throw "DUPLICATED_NAME";
        }
        if (error.response.data?.error === "Color cannot be duplicated") {
          throw "DUPLICATED_COLOR";
        }
      }
    }

    throw "INTERNAL_ERROR";
  }
};
export const getCustomerJobs = async (
  customerId: string,
  filters?: JobFilters,
  order: "asc" | "desc" = "asc",
  nextToken?: string
): Promise<{ items: Job[]; nextToken?: string }> => {
  try {
    const response = await get(`/customers/${customerId}/jobs`, {
      ...filters,
      order,
      nextToken,
    });

    if (
      !response.jobs ||
      !Array.isArray(response.jobs) ||
      response.jobs.some((element: unknown) => !isJob(element)) ||
      (response.nextToken !== undefined &&
        typeof response.nextToken !== "string")
    ) {
      throw "INTERNAL_ERROR";
    }
    return {
      items: response.jobs,
      nextToken: response.nextToken,
    };
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response.status;
      if (status === 404) {
        throw "CUSTOMER_NOT_FOUND";
      }
    }
    throw "INTERNAL_ERROR";
  }
};

export const getJob = async (
  customerId: string,
  jobId: string
): Promise<Job> => {
  try {
    const response = await get(`/customers/${customerId}/jobs/${jobId}`);
    if (!("job" in response) && typeof response.job !== "object") {
      throw "INTERNAL_ERROR";
    }
    if (!isJob(response.job)) {
      throw "INTERNAL_ERROR";
    }
    return response.job;
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 404) {
        throw "NOT_FOUND";
      }
      if (error.response.status === 401) {
        throw "UNAUTHORIZED";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export type JobsPage = {
  jobs: Job[];
  nextToken?: string;
  myEarningsPence?: number;
};

export const getJobs = async (
  filters: JobFilters,
  order: "asc" | "desc" = "asc",
  { nextToken, paginate }: JobsPaginationArguments = { paginate: true }
): Promise<JobsPage> => {
  try {
    const response = await get("/jobs", {
      ...filters,
      isPaid: filters.isPaid === undefined ? undefined : String(filters.isPaid),
      order,
      nextToken,
      paginate: paginate === false ? "false" : "true",
    });
    if (!Array.isArray(response.jobs) || !response.jobs.every(isJob)) {
      throw "INTERNAL_ERROR";
    }
    const earnings = response.myEarningsPence;
    return {
      jobs: response.jobs,
      nextToken: response.nextToken,
      myEarningsPence:
        typeof earnings === "number" &&
        Number.isSafeInteger(earnings) &&
        earnings >= 0
          ? earnings
          : undefined,
    };
  } catch (e) {
    throw "INTERNAL_ERROR";
  }
};

export const getOverdueJobs = async (): Promise<{
  jobs: Job[];
  total: number;
}> => {
  try {
    const response = await get("/jobs/overdue");

    if (
      !Array.isArray(response.jobs) ||
      !response.jobs.every(isJob) ||
      typeof response.total !== "number"
    ) {
      throw "INTERNAL_ERROR";
    }

    return {
      jobs: response.jobs,
      total: response.total,
    };
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const getJobTypes = async (): Promise<JobType[]> => {
  try {
    const response = await get("/job-types");
    if (
      !Array.isArray(response.jobTypes) ||
      !response.jobTypes.every(isJobType)
    ) {
      throw "INTERNAL_ERROR";
    }
    return response.jobTypes;
  } catch {
    throw "INTERNAL_ERROR";
  }
};

const hasEarningsTotals = (value: unknown): value is EarningsTotals => {
  if (!value || typeof value !== "object") return false;
  const totals = value as EarningsTotals;
  return (
    [
      totals.revenuePence,
      totals.collectedPence,
      totals.outstandingPence,
      totals.workerEarningsPence,
      totals.netEarningsPence,
    ].every((amount) => Number.isSafeInteger(amount) && amount >= 0) &&
    totals.outstandingPence === totals.revenuePence - totals.collectedPence &&
    totals.netEarningsPence ===
      totals.collectedPence - totals.workerEarningsPence
  );
};

const isFinancialSummary = (value: unknown): value is FinancialSummaryData => {
  if (!hasEarningsTotals(value) || !("workers" in value)) return false;
  return (
    Array.isArray(value.workers) &&
    value.workers.every(
      (row) =>
        hasEarningsTotals(row) &&
        "userSub" in row &&
        typeof row.userSub === "string" &&
        "name" in row &&
        typeof row.name === "string"
    )
  );
};

export const getBillingSummary = async (
  filters: BillingFilters
): Promise<BillingSummary> => {
  try {
    const response = await get("/billing/summary", filters);

    if (
      typeof response.totalPaidJobs !== "number" ||
      !Number.isFinite(response.totalPaidJobs) ||
      typeof response.totalUnpaidJobs !== "number" ||
      !Number.isFinite(response.totalUnpaidJobs)
    ) {
      throw "INTERNAL_ERROR";
    }

    return {
      totalPaidJobs: response.totalPaidJobs,
      totalUnpaidJobs: response.totalUnpaidJobs,
      financialSummary: isFinancialSummary(response.financialSummary)
        ? response.financialSummary
        : undefined,
    };
  } catch {
    throw "INTERNAL_ERROR";
  }
};
