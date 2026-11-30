import { Alert, Button, CircularProgress, Stack } from "@mui/material";

import { JobsTable } from "../JobTable/JobsTable";
import { useJobs } from "../../hooks/Jobs/useJobs";

type UnpaidJobsListProps = {
  start: string;
  end: string;
};

export const UnpaidJobsList = ({ start, end }: UnpaidJobsListProps) => {
  const { jobs, loading, error, moreToLoad, loadMore, loadingMore } = useJobs(
    { start, end, isPaid: false },
    "desc"
  );

  if (loading) {
    return <CircularProgress aria-label="Loading unpaid jobs" />;
  }

  if (error) {
    return <Alert severity="error">Unable to load unpaid jobs.</Alert>;
  }

  const unpaidJobs = jobs.filter(
    ({ paymentMethod }) => !paymentMethod || paymentMethod === "none"
  );

  return (
    <Stack spacing={2}>
      {unpaidJobs.length > 0 ? (
        <JobsTable jobs={unpaidJobs} compact />
      ) : (
        <Alert severity="info">
          {moreToLoad
            ? "No unpaid jobs found yet."
            : "No unpaid jobs in this date range."}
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
