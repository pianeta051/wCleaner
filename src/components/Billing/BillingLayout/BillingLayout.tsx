import { useEffect, useState } from "react";
import {
  Button,
  Grid,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import customParseFormat from "dayjs/plugin/customParseFormat";
import dayjs, { Dayjs } from "dayjs";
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

dayjs.extend(customParseFormat);
const URL_DATE_FORMAT = "DD-MM-YYYY";

export type Period = { start: Dayjs; end: Dayjs };
type Mode = "month" | "range";

const monthPeriod = (date: Dayjs): Period => ({
  start: date.startOf("month"),
  end: date.endOf("month"),
});

const periodParams = (period: Period, mode: Mode) => ({
  start: period.start.format(URL_DATE_FORMAT),
  end: period.end.format(URL_DATE_FORMAT),
  mode,
});

const DateRangeFields = ({
  period,
  onApply,
}: {
  period: Period;
  onApply: (period: Period) => void;
}) => {
  const [from, setFrom] = useState<Dayjs | null>(period.start);
  const [to, setTo] = useState<Dayjs | null>(period.end);
  const [fromError, setFromError] = useState(false);
  const [toError, setToError] = useState(false);
  const reversed = !!from && !!to && to.isBefore(from, "day");
  const valid =
    from?.isValid() && to?.isValid() && !fromError && !toError && !reversed;

  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      gap={2}
      sx={{ flexWrap: "wrap", alignItems: { sm: "flex-start" } }}
    >
      <DatePicker
        label="From"
        value={from}
        onChange={setFrom}
        onError={(error) => setFromError(!!error)}
        slotProps={{
          textField: {
            size: "small",
            required: true,
            sx: { width: { xs: "100%", sm: 180 }, minWidth: 0 },
            helperText: fromError ? "Enter a valid date." : undefined,
          },
        }}
      />
      <DatePicker
        label="To"
        value={to}
        onChange={setTo}
        onError={(error) => setToError(!!error)}
        slotProps={{
          textField: {
            size: "small",
            required: true,
            sx: { width: { xs: "100%", sm: 180 }, minWidth: 0 },
            error: toError || reversed,
            helperText: toError
              ? "Enter a valid date."
              : reversed
              ? "To must be on or after From."
              : undefined,
          },
        }}
      />
      <Button
        variant="contained"
        disabled={!valid}
        onClick={() => {
          if (valid && from && to) onApply({ start: from, end: to });
        }}
      >
        Apply
      </Button>
    </Stack>
  );
};

export const BillingLayout = () => {
  const [params, setSearchParams] = useSearchParams();
  const from = dayjs(params.get("start") ?? "", URL_DATE_FORMAT, true);
  const to = dayjs(params.get("end") ?? "", URL_DATE_FORMAT, true);
  const valid = from.isValid() && to.isValid() && !to.isBefore(from);
  const period = valid
    ? { start: from.startOf("day"), end: to.endOf("day") }
    : monthPeriod(dayjs());
  const fullMonth =
    period.start.date() === 1 &&
    period.end.isSame(period.start.endOf("month"), "day");
  const mode: Mode =
    !fullMonth || (valid && params.get("mode") === "range") ? "range" : "month";
  const rangeParams = new URLSearchParams(periodParams(period, mode));

  const jobsUrl = (filter: "all" | "paid" | "unpaid") =>
    `/admin/billing/${filter}?${rangeParams.toString()}#${filter}-jobs`;

  useEffect(() => {
    if (!valid) {
      setSearchParams(periodParams(monthPeriod(dayjs()), "month"), {
        replace: true,
      });
    }
  }, [valid, setSearchParams]);

  const selectPeriod = (next: Period, nextMode: Mode) => {
    setSearchParams(periodParams(next, nextMode), { replace: true });
  };

  const start = period.start.format("YYYY-MM-DD HH:mm");
  const end = period.end.format("YYYY-MM-DD HH:mm");
  const { financialSummary, loading, error } = useBillingSummary({
    start,
    end,
  });

  return (
    <BillingContainer sx={{ width: "100%", boxSizing: "border-box" }}>
      <BillingHeader>
        <BillingTitle variant="h4">Job Prices Summary</BillingTitle>

        <Stack
          gap={2}
          sx={{ width: { xs: "100%", sm: "auto" }, maxWidth: "100%" }}
        >
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="Billing period"
            value={mode}
            onChange={(_, next: Mode | null) => {
              if (!next) return;
              selectPeriod(
                next === "month" ? monthPeriod(period.start) : period,
                next
              );
            }}
            sx={{ alignSelf: { sm: "flex-start" } }}
          >
            <ToggleButton value="month">Month</ToggleButton>
            <ToggleButton value="range">Date Range</ToggleButton>
          </ToggleButtonGroup>
          {mode === "month" ? (
            <TextField
              label="Select Month"
              type="month"
              value={period.start.format("YYYY-MM")}
              onChange={(event) => {
                const month = dayjs(event.target.value, "YYYY-MM", true);
                if (month.isValid()) selectPeriod(monthPeriod(month), "month");
              }}
              slotProps={{ inputLabel: { shrink: true } }}
              size="small"
              sx={{ width: { xs: "100%", sm: 220 } }}
            />
          ) : (
            <DateRangeFields
              key={rangeParams.toString()}
              period={period}
              onApply={(next) => selectPeriod(next, "range")}
            />
          )}
        </Stack>
      </BillingHeader>

      <Grid container spacing={3} alignItems="flex-start">
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <Grid container spacing={2} alignItems="flex-start">
            <Grid size={{ xs: 12, md: 7 }} sx={{ minWidth: 0 }}>
              <BillingChart start={start} end={end} />
            </Grid>

            <Grid size={{ xs: 12, md: 5 }} sx={{ minWidth: 0 }}>
              <Stack spacing={2}>
                <TotalJobsCard start={start} end={end} to={jobsUrl("all")} />
                <PaidJobsCard start={start} end={end} to={jobsUrl("paid")} />
                <UnpaidJobsCard
                  start={start}
                  end={end}
                  to={jobsUrl("unpaid")}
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
      <Outlet context={period} />
    </BillingContainer>
  );
};
