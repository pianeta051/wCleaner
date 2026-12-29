import {
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import type { FinancialSummaryData } from "../../types/types";
import { SummaryPanel } from "./BillingLayout/BillingLayout.style";
import { formatPence } from "./FinancialSummary";

const columns = [
  ["revenuePence", "Revenue"],
  ["collectedPence", "Collected"],
  ["workerEarningsPence", "Earnings"],
  ["netEarningsPence", "Business Earnings"],
] as const;

export const WorkerEarnings = ({
  summary,
}: {
  summary: FinancialSummaryData;
}) => {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down("md"));
  const rows = [
    ...summary.workers,
    { ...summary, name: "Total", userSub: null },
  ];

  return (
    <SummaryPanel>
      <Typography component="h2" variant="h6" fontWeight={700}>
        Worker Earnings
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={2}>
        Commissions use the worker and rate recorded at completion. Only
        collected jobs earn commission. Payments already made to workers are not
        deducted.
      </Typography>
      {!summary.workers.length ? (
        <Typography>No completed jobs during the selected period.</Typography>
      ) : compact ? (
        rows.map((row) => (
          <Stack
            key={row.userSub ?? "total"}
            spacing={1}
            sx={{
              borderTop: 1,
              borderColor: "divider",
              py: 2,
              overflowWrap: "anywhere",
            }}
          >
            <Typography fontWeight={700}>{row.name}</Typography>
            {columns.map(([key, label]) => (
              <Stack
                key={key}
                direction="row"
                justifyContent="space-between"
                gap={1}
              >
                <Typography variant="body2">{label}</Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  color={
                    key === "workerEarningsPence"
                      ? "primary.main"
                      : "text.primary"
                  }
                >
                  {formatPence(row[key])}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ))
      ) : (
        <TableContainer>
          <Table aria-label="Worker earnings">
            <TableHead>
              <TableRow>
                <TableCell>Worker</TableCell>
                {columns.map(([key, label]) => (
                  <TableCell key={key} align="right">
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.userSub ?? "total"}
                  sx={
                    row.userSub === null
                      ? {
                          bgcolor: "action.hover",
                          "& th, & td": { fontWeight: 700 },
                        }
                      : {}
                  }
                >
                  <TableCell
                    component="th"
                    scope="row"
                    sx={{ overflowWrap: "anywhere" }}
                  >
                    {row.name}
                  </TableCell>
                  {columns.map(([key]) => (
                    <TableCell
                      key={key}
                      align="right"
                      sx={
                        key === "workerEarningsPence"
                          ? { color: "primary.main", fontWeight: 700 }
                          : {}
                      }
                    >
                      {formatPence(row[key])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </SummaryPanel>
  );
};
