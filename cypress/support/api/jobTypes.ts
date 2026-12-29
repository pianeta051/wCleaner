import type { JobType } from "../../../src/types/types";

import { JOB_TYPES } from "../../fixtures/jobTypes";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockJobTypesOptions = MockOptions & {
  jobTypes?: JobType[];
};

export const mockJobTypes = ({
  jobTypes = JOB_TYPES,
  statusCode = 200,
  delay = 0,
  alias = "getJobTypes",
  error = "Unable to load job types",
}: MockJobTypesOptions = {}) =>
  mockApi({
    method: "GET",
    pathname: "/job-types",
    statusCode,
    delay,
    alias,
    body: isSuccessfulResponse(statusCode) ? { jobTypes } : { error },
  });
