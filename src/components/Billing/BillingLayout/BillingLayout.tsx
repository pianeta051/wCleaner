import { useMemo, useState } from "react";
import { Grid, Stack, TextField } from "@mui/material";
import isoWeek from "dayjs/plugin/isoWeek";
import dayjs from "dayjs";
import {
  BillingContainer,
  BillingHeader,
  BillingTitle,
} from "./BillingLayout.style";
import { useBillingSummary } from "../../../hooks/billing/useBillingSummary";
import { FinancialSummary } from "../FinancialSummary";
import { WorkerEarnings } from "../WorkerEarnings";
import { BillingChart } from "../Billing/BillingChart";
import { TotalJobsCard } from "../TotalJobsCard";
import { PaidJobsCard } from "../PaidJobsCard";
import { UnpaidJobsCard } from "../UnpaidJobsCard";
import { Outlet, useSearchParams } from "react-router-dom";

dayjs.extend(isoWeek);
const UNPAID_PATH = "/admin/billing/unpaid";
const URL_DATE_FORMAT = "DD-MM-YYYY";

export const BillingLayout = () => {
  const [range, setRange] = useState(() => {
    const now = new Date();
    const d = dayjs(now);

    return {
      start: d.startOf("month").startOf("day"),
      end: d.endOf("month").endOf("day"),
    };
  });
  const [_, setSearchParams] = useSearchParams();

  const start = range.start.format("YYYY-MM-DD HH:mm");
  const end = range.end.format("YYYY-MM-DD HH:mm");

  const { financialSummary, loading, error } = useBillingSummary({
    start,
    end,
  });

  const setSelectedMonth = (yearAndMonth: string) => {
    const d = dayjs(yearAndMonth, "YYYY-MM");

    const range = {
      start: d.startOf("month").startOf("day"),
      end: d.endOf("month").endOf("day"),
    };
    setRange(range);
    setSearchParams(
      {
        start: range.start.format(URL_DATE_FORMAT),
        end: range.end.format(URL_DATE_FORMAT),
      },
      { replace: true }
    );
  };

  const formValue = useMemo(() => range.start.format("YYYY-MM"), [range]);

  const rangeParams = new URLSearchParams({
    start: range.start.format(URL_DATE_FORMAT),
    end: range.end.format(URL_DATE_FORMAT),
  });

  return (
    <BillingContainer sx={{ width: "100%", boxSizing: "border-box" }}>
      <BillingHeader>
        <BillingTitle variant="h4">Job Prices Summary</BillingTitle>

        <TextField
          label="Select Month"
          type="month"
          value={formValue}
          onChange={(event) => setSelectedMonth(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          size="small"
          sx={{ width: 220, maxWidth: "100%" }}
        />
      </BillingHeader>

      <Grid container spacing={3} alignItems="flex-start">
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <Grid container spacing={2} alignItems="flex-start">
            <Grid size={{ xs: 12, md: 7 }} sx={{ minWidth: 0 }}>
              <BillingChart start={start} end={end} />
            </Grid>

            <Grid size={{ xs: 12, md: 5 }} sx={{ minWidth: 0 }}>
              <Stack spacing={2}>
                <TotalJobsCard start={start} end={end} />
                <PaidJobsCard start={start} end={end} />
                <UnpaidJobsCard
                  start={start}
                  end={end}
                  to={`${UNPAID_PATH}?${rangeParams.toString()}#unpaid-jobs`}
                />
              </Stack>
            </Grid>
          </Grid>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <FinancialSummary
            summary={financialSummary}
            loading={loading}
            error={Boolean(error)}
          />
        </Grid>
      </Grid>

      {!loading && !error && financialSummary && (
        <WorkerEarnings summary={financialSummary} />
      )}
      <Outlet />
    </BillingContainer>
  );
};
