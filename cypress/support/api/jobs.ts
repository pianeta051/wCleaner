import type { Job } from "../../../src/types/types";

import { CUSTOMER_ID } from "../../fixtures/customers";

import {
  FIRST_JOB,
  FIRST_JOB_ID,
  SECOND_JOB,
  CREATED_JOB,
  UPDATED_JOB,
  createTestJob,
} from "../../fixtures/jobs";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockJobsOptions = MockOptions & {
  jobs?: Job[];
  nextToken?: string;
  query?: Record<string, string>;
  body?: object;
};

export type MockJobOptions = MockOptions & {
  job?: Job;
  body?: object;
};

export type MockDeleteJobOptions = MockOptions & {
  body?: object;
};

// --------------------------------------------------
// List customer jobs
// --------------------------------------------------

export const mockJobs = (
  customerId = CUSTOMER_ID,
  {
    jobs = [FIRST_JOB, SECOND_JOB].map((job) => ({
      ...job,
      customerId,
    })),
    nextToken,
    query,
    statusCode = 200,
    delay = 0,
    alias = "getJobs",
    error = "Unable to load jobs",
    body,
  }: MockJobsOptions = {}
) =>
  mockApi({
    method: "GET",
    pathname: `/customers/${customerId}/jobs`,
    query,
    statusCode,
    delay,
    alias,
    body:
      body ??
      (isSuccessfulResponse(statusCode)
        ? {
            jobs,
            ...(nextToken !== undefined ? { nextToken } : {}),
          }
        : { error }),
  });

// --------------------------------------------------
// Get a single job
// --------------------------------------------------

export const mockJob = (
  customerId = CUSTOMER_ID,
  jobId = FIRST_JOB_ID,
  {
    job = createTestJob({
      id: jobId,
      customerId,
    }),
    statusCode = 200,
    delay = 0,
    alias = "getJob",
    error = "Unable to load job",
    body,
  }: MockJobOptions = {}
) =>
  mockApi({
    method: "GET",
    pathname: `/customers/${customerId}/jobs/${jobId}`,
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { job } : { error }),
  });

// --------------------------------------------------
// Create a job
// --------------------------------------------------

export const mockCreateJob = (
  customerId = CUSTOMER_ID,
  {
    job = {
      ...CREATED_JOB,
      customerId,
    },
    statusCode = 200,
    delay = 0,
    alias = "createJob",
    error = "Unable to create job",
    body,
  }: MockJobOptions = {}
) =>
  mockApi({
    method: "POST",
    pathname: `/customers/${customerId}/job`,
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { job } : { error }),
  });

// --------------------------------------------------
// Edit a job
// --------------------------------------------------

export const mockEditJob = (
  customerId = CUSTOMER_ID,
  jobId = FIRST_JOB_ID,
  {
    job = {
      ...UPDATED_JOB,
      id: jobId,
      customerId,
    },
    statusCode = 200,
    delay = 0,
    alias = "editJob",
    error = "Unable to edit job",
    body,
  }: MockJobOptions = {}
) =>
  mockApi({
    method: "PUT",
    pathname: `/customers/${customerId}/jobs/${jobId}`,
    statusCode,
    delay,
    alias,
    body: body ?? (isSuccessfulResponse(statusCode) ? { job } : { error }),
  });

// --------------------------------------------------
// Delete a job
// --------------------------------------------------

export const mockDeleteJob = (
  customerId = CUSTOMER_ID,
  jobId = FIRST_JOB_ID,
  {
    statusCode = 204,
    delay = 0,
    alias = "deleteJob",
    error = "Unable to delete job",
    body,
  }: MockDeleteJobOptions = {}
) =>
  mockApi({
    method: "DELETE",
    pathname: `/customers/${customerId}/job/${jobId}`,
    statusCode,
    delay,
    alias,
    body:
      statusCode === 204
        ? undefined
        : body ?? (isSuccessfulResponse(statusCode) ? undefined : { error }),
  });
