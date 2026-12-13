import { getCustomerInvoices } from "../../services/invoices";
import { extractErrorCode } from "../../services/error";
import { Invoice } from "../../types/types";
import useSWRInfinite from "swr/infinite";

type CustomerInvoicesKey = readonly [
  string,
  string,
  string | undefined,
  boolean
];

type CustomerInvoicesResponse = {
  invoices: Invoice[];
  nextToken?: string;
};

type KeyFunction = (
  index: number,
  previousPageData: CustomerInvoicesResponse | null
) => CustomerInvoicesKey | null;

export const keyFunctionGenerator: (
  customerId?: string,
  paginate?: boolean
) => KeyFunction =
  (customerId, paginate = true) =>
  (index, previousPageData) => {
    if (!customerId) {
      return null;
    }

    // Stop requesting pages when pagination is disabled.
    if (index > 0 && !paginate) {
      return null;
    }

    // Stop requesting pages when the last page has been reached.
    if (index > 0 && !previousPageData?.nextToken) {
      return null;
    }

    return [
      "customer-invoices",
      customerId,
      previousPageData?.nextToken,
      paginate,
    ];
  };

export const useCustomerInvoices = (customerId?: string, paginate = true) => {
  const {
    data,
    error,
    isLoading: loading,
    isValidating: loadingMore,
    setSize,
    mutate,
  } = useSWRInfinite<CustomerInvoicesResponse, Error, KeyFunction>(
    keyFunctionGenerator(customerId, paginate),
    async (key) => {
      const [, currentCustomerId, nextToken, shouldPaginate] =
        key as CustomerInvoicesKey;

      return getCustomerInvoices(currentCustomerId, {
        nextToken,
        disabled: !shouldPaginate,
      });
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );

  const invoices: Invoice[] = data?.flatMap((page) => page.invoices) ?? [];

  const moreToLoad = paginate && Boolean(data?.[data.length - 1]?.nextToken);

  const loadMore = () => {
    if (!moreToLoad || loading || loadingMore) {
      return;
    }

    return setSize((size) => size + 1);
  };

  return {
    invoices,
    moreToLoad,
    error: extractErrorCode(error),
    loading,
    loadMore,
    loadingMore,
    reload: mutate,
  };
};
