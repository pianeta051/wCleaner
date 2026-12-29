import { FC, useMemo } from "react";
import { Box, Divider, Typography } from "@mui/material";

import {
  EarningsPanel,
  PerformanceCard,
  PerformanceHeader,
  UserColorIndicator,
  RevenueContainer,
  StatisticsContainer,
  MetricLabel,
  MetricValue,
} from "./UserPerformanceSummary.style";

import type { Job, JobAssignation } from "../../../types/types";
import { getJobPerformance } from "../../../utils/userJobPerformance";

type UserPerformanceSummaryProps = {
  jobs: Job[];
  user: JobAssignation;
  myEarningsPence?: number | null;
};

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

const formatCurrency = (pence: number): string =>
  currencyFormatter.format(pence / 100);

export const UserPerformanceSummary: FC<UserPerformanceSummaryProps> = ({
  jobs,
  user,
  myEarningsPence,
}) => {
  const { totals } = useMemo(
    () => getJobPerformance(jobs, user.sub),
    [jobs, user.sub]
  );

  return (
    <PerformanceCard variant="outlined">
      <PerformanceHeader>
        <UserColorIndicator
          sx={{
            backgroundColor: user.color || "#3174ad",
          }}
        />

        <Typography variant="subtitle1" fontWeight={700}>
          {user.name || user.email}
        </Typography>
      </PerformanceHeader>

      <Box sx={{ mb: 2 }}>
        <MetricLabel>Generated Revenue</MetricLabel>

        <Typography variant="h4" fontWeight={700} color="success.main">
          {formatCurrency(totals.generatedPence)}
        </Typography>
      </Box>

      <RevenueContainer>
        <Box>
          <MetricLabel>Paid</MetricLabel>

          <MetricValue color="success.main">
            {formatCurrency(totals.collectedPence)}
          </MetricValue>
        </Box>

        <Box>
          <MetricLabel>Unpaid</MetricLabel>

          <MetricValue color="warning.main">
            {formatCurrency(totals.outstandingPence)}
          </MetricValue>
        </Box>
      </RevenueContainer>

      {myEarningsPence !== undefined && (
        <EarningsPanel>
          <Typography variant="subtitle2" fontWeight={700}>
            My Earnings
          </Typography>
          {myEarningsPence === null ? (
            <MetricLabel>Earnings unavailable for this period.</MetricLabel>
          ) : (
            <>
              <MetricValue color="primary.main">
                {formatCurrency(myEarningsPence)}
              </MetricValue>
              <MetricLabel>
                Commission on completed, paid jobs, including reassigned work.
              </MetricLabel>
            </>
          )}
        </EarningsPanel>
      )}

      <Divider />

      <StatisticsContainer>
        <Box>
          <MetricValue color="success.main">{totals.completedJobs}</MetricValue>

          <MetricLabel>Completed</MetricLabel>
        </Box>

        <Box>
          <MetricValue color="warning.main">{totals.pendingJobs}</MetricValue>

          <MetricLabel>Pending</MetricLabel>
        </Box>
      </StatisticsContainer>
    </PerformanceCard>
  );
};
