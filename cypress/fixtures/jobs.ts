import { jobFactory } from "../../src/factories/job";
import type { Job } from "../../src/types/types";

import { CUSTOMER_ID } from "./customers";

import { FIRST_USER, SECOND_USER, createJobAssignation } from "./users";

import { FIRST_ADDRESS, SECOND_ADDRESS } from "./addresses";

import { FIRST_JOB_TYPE, SECOND_JOB_TYPE } from "./jobTypes";

export const FIRST_JOB_ID = "job-001";

export const SECOND_JOB_ID = "job-002";

export const THIRD_JOB_ID = "job-003";

export const FOURTH_JOB_ID = "job-004";

export const createTestJob = (overrides: Partial<Job> = {}): Job =>
  jobFactory.build({
    id: FIRST_JOB_ID,
    customerId: CUSTOMER_ID,

    date: "2025-06-15",
    startTime: "09:00",
    endTime: "11:00",

    price: 100,

    assignedTo: createJobAssignation(FIRST_USER),

    jobTypeId: FIRST_JOB_TYPE.id,
    jobTypeName: FIRST_JOB_TYPE.name,

    addressId: FIRST_ADDRESS.id,
    address: FIRST_ADDRESS.address,
    postcode: FIRST_ADDRESS.postcode,

    status: "pending",
    paymentMethod: "none",

    ...overrides,
  });

export const FIRST_JOB = createTestJob();

export const SECOND_JOB = createTestJob({
  id: SECOND_JOB_ID,

  date: "2025-06-16",
  startTime: "12:00",
  endTime: "13:00",

  price: 150,

  assignedTo: createJobAssignation(SECOND_USER),

  jobTypeId: SECOND_JOB_TYPE.id,
  jobTypeName: SECOND_JOB_TYPE.name,

  addressId: SECOND_ADDRESS.id,
  address: SECOND_ADDRESS.address,
  postcode: SECOND_ADDRESS.postcode,

  status: "completed",
  paymentMethod: "cash",
});

export const THIRD_JOB = createTestJob({
  id: THIRD_JOB_ID,

  date: "2025-06-14",

  price: 75,

  status: "cancelled",
});

export const FOURTH_JOB = createTestJob({
  id: FOURTH_JOB_ID,

  date: "2025-06-13",

  price: 50,
});

export const CREATED_JOB = createTestJob({
  id: "job-created",

  date: "2025-06-20",

  price: 250,
});

export const UPDATED_JOB = createTestJob({
  price: 275,
});

export const JOBS: Job[] = [FIRST_JOB, SECOND_JOB, THIRD_JOB, FOURTH_JOB];
