import type { JobType } from "../../src/types/types";

export const FIRST_JOB_TYPE_ID = "job-type-001";

export const SECOND_JOB_TYPE_ID = "job-type-002";

export const FIRST_JOB_TYPE: JobType = {
  id: FIRST_JOB_TYPE_ID,
  name: "Window Cleaning",
  color: "#1976d2",
};

export const SECOND_JOB_TYPE: JobType = {
  id: SECOND_JOB_TYPE_ID,
  name: "Gutter Cleaning",
  color: "#388e3c",
};

export const JOB_TYPES: JobType[] = [FIRST_JOB_TYPE, SECOND_JOB_TYPE];
