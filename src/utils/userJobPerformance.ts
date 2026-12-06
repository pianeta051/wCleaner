import dayjs from "dayjs";
import type { Job } from "../types/types";

export const getJobPerformance = (
  jobs: Job[],
  userSub: string,
  today = dayjs().format("YYYY-MM-DD")
) => {
  const rows = jobs
    .filter((job) => job.assignedTo?.sub === userSub)
    .map((job) => {
      const status = job.status ?? "pending";

      const completed = status === "completed";

      const scheduled = status === "pending" && job.date >= today;

      const overdue = status === "pending" && job.date < today;

      const paid =
        completed && Boolean(job.paymentMethod) && job.paymentMethod !== "none";

      const pricePence = Math.round(job.price * 100);

      return {
        job,
        status,
        scheduled,
        overdue,
        forecastPence: scheduled ? pricePence : 0,
        generatedPence: completed ? pricePence : 0,
        collectedPence: paid ? pricePence : 0,
        outstandingPence: completed && !paid ? pricePence : 0,
      };
    });

  const totals = {
    assignedJobs: rows.length,
    completedJobs: 0,
    pendingJobs: 0,
    scheduledJobs: 0,
    overdueJobs: 0,
    cancelledJobs: 0,
    forecastPence: 0,
    generatedPence: 0,
    collectedPence: 0,
    outstandingPence: 0,
  };

  for (const row of rows) {
    if (row.status === "completed") totals.completedJobs += 1;
    if (row.status === "pending") totals.pendingJobs += 1;
    if (row.status === "cancelled") totals.cancelledJobs += 1;
    if (row.scheduled) totals.scheduledJobs += 1;
    if (row.overdue) totals.overdueJobs += 1;

    totals.forecastPence += row.forecastPence;
    totals.generatedPence += row.generatedPence;
    totals.collectedPence += row.collectedPence;
    totals.outstandingPence += row.outstandingPence;
  }

  const activeJobs = totals.completedJobs + totals.pendingJobs;

  const completionRate =
    activeJobs > 0 ? totals.completedJobs / activeJobs : null;

  return {
    rows,
    totals,
    completionRate,
  };
};
