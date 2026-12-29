import useSWR from "swr";
import { useMemo } from "react";

import { getJobInvoice } from "../../services/invoices";
import { Invoice } from "../../types/types";
import { extractErrorCode } from "../../services/error";

export const useJobInvoice = (customerId?: string, jobId?: string) => {
  const shouldFetch = useMemo(
    () => !!customerId && !!jobId,
    [customerId, jobId]
  );

  const key = useMemo(
    () => (shouldFetch ? ["invoice", customerId, jobId] : null),
    [shouldFetch, customerId, jobId]
  );

  const { data, error, isLoading, mutate } = useSWR<Invoice, string>(
    key,
    () => getJobInvoice(customerId as string, jobId as string),
    {
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );

  const code = extractErrorCode(error);

  return {
    invoice: code === "INVOICE_NOT_FOUND" ? undefined : data,
    loading: isLoading,
    error: code,
    reload: mutate,
  };
};
