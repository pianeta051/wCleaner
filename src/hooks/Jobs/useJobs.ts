import useSWRInfinite from "swr/infinite";
import { useAuth } from "../../context/AuthContext";
import { getJobs, type JobsPage } from "../../services/jobs";
import { extractErrorCode } from "../../services/error";
import { Job, JobFilters } from "../../types/types";

type KeyFunction = (
  index: number,
  previousPageData: JobsPage | null
) =>
  | readonly [
      string,
      JobFilters,
      "desc" | "asc",
      string | undefined,
      boolean,
      string,
      boolean
    ]
  | null;

export const keyFunctionGenerator =
  (
    userId: string | undefined,
    isAdmin: boolean,
    filters: JobFilters,
    order: "desc" | "asc" = "asc",
    paginate = true
  ): KeyFunction =>
  (index, previousPageData) => {
    if (!userId || (index > 0 && !previousPageData?.nextToken)) {
      return null;
    }

    return [
      "jobs",
      filters,
      order,
      previousPageData?.nextToken,
      paginate,
      userId,
      isAdmin,
    ];
  };

export const useJobs = (
  filters: JobFilters,
  order: "desc" | "asc" = "asc",
  paginate = true
) => {
  const { user, isInGroup } = useAuth();
  const {
    data,
    error,
    isLoading: loading,
    isValidating: loadingMore,
    setSize,
    mutate,
  } = useSWRInfinite<JobsPage, Error, KeyFunction>(
    keyFunctionGenerator(
      user?.userId,
      isInGroup("Admin"),
      filters,
      order,
      paginate
    ),
    async ([_operation, filters, order, nextToken, paginate]) =>
      getJobs(filters, order, { nextToken, paginate })
  );

  const loadMore = () => setSize((size) => size + 1);

  const jobs: JobsPage["jobs"] =
    data?.reduce((acc, { jobs }) => {
      return [...acc, ...jobs];
    }, [] as Job[]) ?? [];

  const moreToLoad = !!data?.[data.length - 1].nextToken;

  return {
    jobs,
    myEarningsPence: paginate ? undefined : data?.[0]?.myEarningsPence,
    moreToLoad,
    error: extractErrorCode(error),
    loading,
    loadMore,
    loadingMore,
    reload: mutate,
  };
};
