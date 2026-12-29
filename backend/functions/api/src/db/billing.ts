import { getUserInfo } from "../authentication";
import type { JobFilters } from "../types";
import { commissionPence, getJobs } from "./jobs";

const emptyTotals = () => ({
  revenuePence: 0,
  collectedPence: 0,
  workerEarningsPence: 0,
});

type Totals = ReturnType<typeof emptyTotals>;

const summarize = (totals: Totals) => ({
  ...totals,
  outstandingPence: totals.revenuePence - totals.collectedPence,
  netEarningsPence: totals.collectedPence - totals.workerEarningsPence,
});

const workerName = async (sub: string) => {
  if (!sub) return "Unassigned";
  try {
    const user = await getUserInfo(sub);
    return user.name || user.email || sub;
  } catch (error) {
    // A missing profile must not erase historical earnings.
    const deleted =
      error instanceof Error && error.name === "UserNotFoundException";
    return (deleted ? "Deleted user" : "Unknown user") + " · " + sub.slice(-8);
  }
};

export const getBillingSummary = async (filters: JobFilters) => {
  const { items } = await getJobs(filters, "asc", undefined, false);
  const byWorker = new Map<string, Totals>();
  const totals = emptyTotals();
  let totalPaidJobs = 0;
  let totalUnpaidJobs = 0;

  for (const job of items) {
    const price = Number(job.price?.N ?? 0);
    const payment = job.payment_method?.S;
    const paid = Boolean(payment && payment !== "none");

    // Keep the original all-jobs cards in pounds, independent of completion.
    if (paid) totalPaidJobs += price;
    if (payment === "none") totalUnpaidJobs += price;

    if (job.status?.S !== "completed") continue;
    const beneficiary = job.commission_user_sub?.S;
    const sub = beneficiary || job.assigned_to?.S || "";
    const worker = byWorker.get(sub) ?? emptyTotals();
    byWorker.set(sub, worker);

    const pricePence = Math.round(price * 100);
    const earnings = beneficiary ? commissionPence(job) : 0;
    for (const row of [worker, totals]) {
      row.revenuePence += pricePence;
      if (paid) row.collectedPence += pricePence;
      row.workerEarningsPence += earnings;
    }
  }

  const workers = await Promise.all(
    Array.from(byWorker, async ([userSub, amounts]) => ({
      userSub,
      name: await workerName(userSub),
      ...summarize(amounts),
    }))
  );
  workers.sort(
    (a, b) =>
      b.workerEarningsPence - a.workerEarningsPence ||
      a.name.localeCompare(b.name)
  );

  return {
    totalPaidJobs,
    totalUnpaidJobs,
    financialSummary: { ...summarize(totals), workers },
  };
};
