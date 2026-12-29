import useSWR from "swr";

import { useAuth } from "../../context/AuthContext";
import { extractErrorCode } from "../../services/error";
import { getBillingSummary } from "../../services/jobs";
import { BillingFilters } from "../../types/types";

export const useBillingSummary = (filters: BillingFilters) => {
  const { user, isInGroup } = useAuth();
  const key =
    user?.userId && isInGroup("Admin")
      ? (["billing-summary", filters, user.userId] as const)
      : null;
  const { data, error, isLoading, mutate } = useSWR(key, ([, range]) =>
    getBillingSummary(range)
  );

  return {
    financialSummary: data?.financialSummary,
    totalPaidJobs: data?.totalPaidJobs ?? 0,
    totalUnpaidJobs: data?.totalUnpaidJobs ?? 0,
    loading: isLoading,
    error: extractErrorCode(error),
    reload: mutate,
  };
};
