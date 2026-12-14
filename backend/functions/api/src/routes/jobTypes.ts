import { Router } from "express";
import {
  addJobType,
  deleteJobType,
  editJobType,
  getJobTypes,
} from "../db/jobTypes";
import { withMessages } from "../errors";
import { requireAdmin } from "../http";
import { mapJobType, mapJobTypeFromRequestBody } from "../mappers";

export const jobTypesRouter = Router();

const validationMessages = withMessages({
  NAME_CANNOT_BE_EMPTY: "Name cannot be empty",
  COLOR_CANNOT_BE_EMPTY: "Color cannot be empty",
  NAME_ALREADY_EXISTS: "Name cannot be duplicated",
  COLOR_ALREADY_EXISTS: "Color cannot be duplicated",
});

jobTypesRouter.post("/job-type", async function (req, res) {
  requireAdmin(req, "You must be Admin");
  const createJobType = await addJobType(req.body).catch(validationMessages);
  res.json({ jobType: createJobType });
});

jobTypesRouter.get("/job-types", async function (_req, res) {
  const { items } = await getJobTypes();
  const jobTypes = items.map(mapJobType);
  res.json({ jobTypes });
});

jobTypesRouter.put("/job-type/:jobTypeId", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const jobTypeUpdated = await editJobType(
    req.params.jobTypeId,
    mapJobTypeFromRequestBody(req.body)
  ).catch(validationMessages);

  res.json({ jobType: jobTypeUpdated });
});

jobTypesRouter.delete("/job-type/:jobTypeId", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  await deleteJobType(req.params.jobTypeId);
  res.json({ message: "Job Type Deleted" });
});
