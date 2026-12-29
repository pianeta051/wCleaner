import {
  Alert,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import type { FinancialSummaryData } from "../../types/types";
import {
  NetEarningsPanel,
  SummaryPanel,
} from "./BillingLayout/BillingLayout.style";

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export const formatPence = (pence: number) => gbp.format(pence / 100);

type FinancialSummaryProps = {
  summary?: FinancialSummaryData;
  loading: boolean;
  error: boolean;
};

export const FinancialSummary = ({
  summary,
  loading,
  error,
}: FinancialSummaryProps) => (
  <SummaryPanel>
    <Stack spacing={2}>
      <div>
        <Typography component="h2" variant="h6" fontWeight={700}>
          Financial Summary
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Completed jobs scheduled during the selected period.
        </Typography>
      </div>

      {loading ? (
        <CircularProgress size={24} aria-label="Loading financial summary" />
      ) : error || !summary ? (
        <Alert severity={error ? "error" : "info"}>
          {error
            ? "Unable to load earnings."
            : "Earnings are unavailable for this period."}
        </Alert>
      ) : (
        <>
          {(
            [
              ["Total Revenue", summary.revenuePence],
              ["Total Collected", summary.collectedPence],
              ["Outstanding", summary.outstandingPence],
            ] as const
          ).map(([label, value]) => (
            <Stack
              key={label}
              direction="row"
              justifyContent="space-between"
              flexWrap="wrap"
              gap={1}
            >
              <Typography>{label}</Typography>
              <Typography fontWeight={600}>{formatPence(value)}</Typography>
            </Stack>
          ))}
          <Divider />
          <Stack
            direction="row"
            justifyContent="space-between"
            flexWrap="wrap"
            gap={1}
          >
            <Typography>Workers’ Earnings</Typography>
            <Typography color="primary.main" fontWeight={700}>
              {formatPence(summary.workerEarningsPence)}
            </Typography>
          </Stack>
          <NetEarningsPanel>
            <Typography variant="subtitle2">Net Earnings</Typography>
            <Typography variant="h4" fontWeight={700} color="success.main">
              {formatPence(summary.netEarningsPence)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Collected revenue minus commissions, before other expenses.
            </Typography>
          </NetEarningsPanel>
        </>
      )}
    </Stack>
  </SummaryPanel>
);
