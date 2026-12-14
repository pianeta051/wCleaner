import type { JobFilters } from "../types";
import { getJobs } from "./jobs";

export const calculateTotalFromJobs = async (
  filters: JobFilters
): Promise<number> => {
  const { items } = await getJobs(filters, "asc", undefined, false);
  return items.reduce((total, job) => total + Number(job.price?.N ?? 0), 0);
};
