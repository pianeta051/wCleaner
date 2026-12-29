import { useEffect } from "react";
import { Alert, Button, CircularProgress, Stack } from "@mui/material";

import { JobsTable } from "../JobTable/JobsTable";
import { useJobs } from "../../hooks/Jobs/useJobs";

type BillingJobsListProps = {
  start: string;
  end: string;
  isPaid?: boolean;
  onReady: () => void;
};

export const BillingJobsList = ({
  start,
  end,
  isPaid,
  onReady,
}: BillingJobsListProps) => {
  const { jobs, loading, error, moreToLoad, loadMore, loadingMore } = useJobs(
    { start, end, isPaid },
    "desc"
  );

  useEffect(() => {
    if (!loading) onReady();
  }, [loading, onReady]);

  const label =
    isPaid === undefined ? "jobs" : isPaid ? "paid jobs" : "unpaid jobs";

  if (loading) {
    return <CircularProgress aria-label={`Loading ${label}`} />;
  }

  if (error) {
    return <Alert severity="error">Unable to load {label}.</Alert>;
  }

  // Some API versions return mixed pages even when isPaid is supplied.
  const visibleJobs =
    isPaid === undefined
      ? jobs
      : jobs.filter(({ paymentMethod }) => {
          const paid = !!paymentMethod && paymentMethod !== "none";
          return paid === isPaid;
        });

  return (
    <Stack spacing={2}>
      {visibleJobs.length > 0 ? (
        <JobsTable jobs={visibleJobs} compact />
      ) : (
        <Alert severity="info">
          {moreToLoad
            ? `No ${label} found yet.`
            : `No ${label} in this date range.`}
        </Alert>
      )}

      {moreToLoad && (
        <Button
          variant="outlined"
          onClick={loadMore}
          disabled={loadingMore}
          sx={{ alignSelf: "center" }}
        >
          {loadingMore ? "Loading..." : "Load more"}
        </Button>
      )}
    </Stack>
  );
};
