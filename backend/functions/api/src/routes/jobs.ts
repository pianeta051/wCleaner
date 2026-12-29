import { Router } from "express";
import { getCallerInfo, getJobUsers, type UserInfo } from "../authentication";
import { updateDueDateForAddress } from "../db/addresses";
import {
  addCustomerJob,
  deleteJobFromCustomer,
  editJobFromCustomer,
  getAddressesForJobs,
  getCustomerJobs,
  getJob,
  getJobCustomers,
  getJobItem,
  getJobs,
  getOverdueJobs,
  updateJobStatus,
} from "../db/jobs";
import { getJobType } from "../db/jobTypes";
import {
  ForbiddenError,
  isApiError,
  UnauthorizedError,
  withMessages,
} from "../errors";
import { requireAdmin, requireCaller, str } from "../http";
import {
  mapCustomerJobs,
  mapJob,
  mapJobFromRequestBody,
  mapJobTemporalFilters,
  mapJobType,
} from "../mappers";
import { generateToken, parseToken } from "../token";

export const jobsRouter = Router();

jobsRouter.get("/jobs", async function (req, res) {
  const nextToken = str(req.query.nextToken);
  const startParameter = str(req.query.start);
  const endParameter = str(req.query.end);
  const paginate = req.query.paginate !== "false";
  const { start, end } = mapJobTemporalFilters(startParameter, endParameter);
  const order = str(req.query.order);
  const exclusiveStartKey = parseToken(nextToken);
  const { userSub, isAdmin } = requireCaller(req);
  const {
    items: jobsFromDB,
    lastEvaluatedKey,
    myEarningsPence,
  } = await getJobs(
    {
      start,
      end,
      assignedTo: isAdmin ? undefined : userSub,
    },
    order,
    exclusiveStartKey,
    paginate
  );

  const responseToken = generateToken(lastEvaluatedKey);

  const jobs = jobsFromDB.map(mapJob);
  const noJobUsers: Record<string, UserInfo> = {};

  const [customers, jobUsers, addresses] = await Promise.all([
    getJobCustomers(jobs),
    isAdmin ? getJobUsers(jobsFromDB) : noJobUsers,
    getAddressesForJobs(jobs),
  ]);

  const enrichedJobs = jobs.map((job) => {
    const address = addresses[`${job.customerId}_${job.addressId}`];
    return {
      ...job,
      customer: customers[String(job.customerId)],
      address: address?.address ?? address?.name ?? "Unknown",
      postcode: address?.postcode ?? "",
      assignedTo: jobUsers[String(job.id)],
    };
  });

  res.json({ jobs: enrichedJobs, nextToken: responseToken, myEarningsPence });
});

jobsRouter.get("/jobs/overdue", async function (req, res) {
  const { userSub, isAdmin } = requireCaller(req);
  const jobsFromDB = await getOverdueJobs(isAdmin ? undefined : userSub);

  const jobs = jobsFromDB.map(mapJob);

  const customers = await getJobCustomers(jobs);

  const enrichedJobs = jobs.map((job) => ({
    ...job,
    customer: customers[String(job.customerId)],
  }));

  res.json({
    jobs: enrichedJobs,
    total: enrichedJobs.length,
  });
});

jobsRouter.get("/customers/:customerId/jobs/:jobId", async function (req, res) {
  const customerId = req.params.customerId;
  const jobId = req.params.jobId;
  const { userSub, isAdmin } = requireCaller(req);
  try {
    const jobFromDb = await getJob(customerId, jobId);
    const mappedJob = mapJob(jobFromDb);
    if (!isAdmin && jobFromDb.assigned_to?.S !== userSub) {
      res.status(401).json({ message: "User not allowed to visit this job" });
      return;
    }
    const noJobUsers: Record<string, UserInfo> = {};
    const [jobUsers, jobType, addresses] = await Promise.all([
      isAdmin ? getJobUsers([jobFromDb]) : noJobUsers,
      getJobType(mappedJob.jobTypeId),
      getAddressesForJobs([mappedJob]),
    ]);
    let job;
    if (isAdmin) {
      job = { ...mappedJob, assignedTo: jobUsers[String(mappedJob.id)] };
    } else {
      const customer = mappedJob.customer!;
      const restrictedCustomer = {
        id: customer.id,
        slug: customer.slug,
        name: customer.name,
        address: customer.address,
        postcode: customer.postcode,
        fileUrls: customer.fileUrls,
        notes: customer.notes,
      };
      job = { ...mappedJob, customer: restrictedCustomer };
    }
    const jobTypeName = mapJobType(jobType).name;
    const address = addresses[`${job.customerId}_${job.addressId}`];

    res.json({
      job: {
        ...job,
        jobTypeName,
        address: address?.address ?? address?.name ?? "Unknown",
        postcode: address?.postcode ?? "",
      },
    });
  } catch (e) {
    // Kept here: this route answers `{ message }` rather than `{ error }`.
    if (!isApiError(e, "JOB_NOT_FOUND")) throw e;
    res.status(404).json({ message: "The job doesn't exist" });
  }
});

jobsRouter.get("/customers/:customerId/jobs", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const id = req.params.customerId;
  const nextToken = str(req.query.nextToken);
  const limit = str(req.query.limit);

  const exclusiveStartKey = nextToken ? parseToken(nextToken) : undefined;
  const startParameter = str(req.query.start);
  const endParameter = str(req.query.end);
  const minPriceParameter = req.query.minPrice;
  const maxPriceParameter = req.query.maxPrice;
  const assignedToParameter = str(req.query.assignedTo);
  const jobTypeIdParameter = str(req.query.jobTypeId);
  const addressIdParameter = str(req.query.addressId);
  const { start, end } = mapJobTemporalFilters(startParameter, endParameter);
  const order = str(req.query.order);

  const minPrice =
    minPriceParameter !== undefined ? Number(minPriceParameter) : undefined;

  const maxPrice =
    maxPriceParameter !== undefined ? Number(maxPriceParameter) : undefined;
  const { items, lastEvaluatedKey } = await getCustomerJobs(
    id,
    {
      start,
      end,
      minPrice,
      maxPrice,
      assignedTo: assignedToParameter,
      jobTypeId: jobTypeIdParameter,
      addressId: addressIdParameter,
    },
    order,
    exclusiveStartKey,
    limit
  );

  const responseToken = generateToken(lastEvaluatedKey);
  const jobs = items.map(mapCustomerJobs);
  const [jobUsers, addresses] = await Promise.all([
    getJobUsers(items),
    getAddressesForJobs(jobs),
  ]);
  const enrichedJobs = jobs.map((job) => {
    const address = addresses[`${job.customerId}_${job.addressId}`];
    return {
      ...job,
      address: address?.address ?? address?.name ?? "Unknown",
      postcode: address?.postcode ?? "",
      assignedTo: jobUsers[job.id],
    };
  });

  res.json({
    jobs: enrichedJobs,
    nextToken: responseToken,
  });
});

jobsRouter.post("/customers/:customerId/job", async function (req, res) {
  const { userSub } = requireAdmin(req, "User unauthorized");
  const customerId = req.params.customerId;
  const job = mapJobFromRequestBody(req.body);
  const assignedTo = job.assignedTo || userSub;
  // Before the write, so a Cognito failure leaves nothing behind.
  const { email, name, color } = (await getCallerInfo(req)) ?? {};
  const createdJob = await addCustomerJob(customerId, job, assignedTo).catch(
    withMessages({ CUSTOMER_NOT_FOUND: "Customer not registered!" })
  );
  await updateDueDateForAddress(customerId, job.addressId);

  res.json({
    job: {
      ...createdJob,
      customerId,
      assignedTo: {
        sub: assignedTo,
        email,
        name,
        color,
      },
    },
  });
});

jobsRouter.put("/customers/:customerId/jobs/:jobId", async function (req, res) {
  // 401 rather than 403: the front-end checks for it.
  if (!requireCaller(req).isAdmin) {
    throw new UnauthorizedError("User unauthorized");
  }

  const { customerId, jobId } = req.params;
  const updatedJob = mapJobFromRequestBody(req.body);
  const current = await getJobItem(customerId, jobId);
  const jobUpdated = await editJobFromCustomer(
    customerId,
    jobId,
    updatedJob,
    current
  );
  await updateDueDateForAddress(customerId, jobUpdated.addressId);

  res.json({ job: { ...jobUpdated, assignedTo: undefined, id: jobId } });
});

jobsRouter.put(
  "/customers/:customerId/jobs/:jobId/status",
  async function (req, res) {
    const { customerId, jobId } = req.params;
    const { status } = req.body;

    if (!status) {
      res.status(400).json({ error: "Missing status value" });
      return;
    }

    const { userSub, isAdmin } = requireCaller(req);
    const jobNotFound = withMessages({ JOB_NOT_FOUND: "Job not found" });

    const jobFromDb = await getJobItem(customerId, jobId).catch(jobNotFound);

    if (!isAdmin && jobFromDb.assigned_to?.S !== userSub) {
      throw new ForbiddenError("User unauthorized");
    }

    if (status === "cancelled") {
      res.status(400).json({
        error: "Status 'cancelled' cannot be updated via this endpoint",
      });
      return;
    }

    await updateJobStatus(customerId, jobId, status, jobFromDb).catch(
      jobNotFound
    );
    await updateDueDateForAddress(customerId, jobFromDb.address_id.S);

    res.json({ status });
  }
);

jobsRouter.delete(
  "/customers/:customerId/job/:jobId",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const customerId = req.params.customerId;
    const jobId = req.params.jobId;
    const jobFromDb = await getJobItem(customerId, jobId);
    await deleteJobFromCustomer(customerId, jobId);
    await updateDueDateForAddress(customerId, jobFromDb.address_id.S);
    res.json({ message: "Job Deleted" });
  }
);
