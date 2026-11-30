import { Alert, Stack, Typography } from "@mui/material";
import { FC, useMemo } from "react";
import dayjs from "dayjs";
import { useSearchParams } from "react-router-dom";
import { UnpaidJobsList } from "../../../components/UnpaidJobsList/UnpaidJobsList";

const URL_DATE_FORMAT = "DD-MM-YYYY";

export const UnpaidJobs: FC = () => {
  const [searchParams] = useSearchParams();

  const range = useMemo(() => {
    const urlStart = dayjs(
      searchParams.get("start") ?? "",
      URL_DATE_FORMAT,
      true
    );
    const urlEnd = dayjs(searchParams.get("end") ?? "", URL_DATE_FORMAT, true);
    const validUrlRange =
      urlStart.isValid() && urlEnd.isValid() && !urlEnd.isBefore(urlStart);

    const range = validUrlRange
      ? { start: urlStart.startOf("day"), end: urlEnd.endOf("day") }
      : null;
    return range;
  }, [searchParams]);

  return (
    <Stack
      component="section"
      id="unpaid-jobs"
      aria-labelledby="unpaid-jobs-title"
      spacing={2}
      sx={{ scrollMarginTop: 96 }}
    >
      <Typography id="unpaid-jobs-title" component="h2" variant="h5">
        Unpaid Jobs
      </Typography>

      {range ? (
        <UnpaidJobsList
          start={range.start.format("YYYY-MM-DD")}
          end={range.end.format("YYYY-MM-DD")}
        />
      ) : (
        <Alert severity="warning">
          Select a valid date range from Billing.
        </Alert>
      )}
    </Stack>
  );
};
