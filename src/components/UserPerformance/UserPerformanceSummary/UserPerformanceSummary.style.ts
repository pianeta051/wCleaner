import { Box, Card, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export const PerformanceCard = styled(Card)(({ theme }) => ({
  padding: theme.spacing(2),
  width: "100%",
  boxSizing: "border-box",
}));

export const PerformanceHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  marginBottom: theme.spacing(2),
}));

export const UserColorIndicator = styled(Box)({
  width: 12,
  height: 12,
  borderRadius: "50%",
  flexShrink: 0,
});

export const RevenueContainer = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(2),
  marginBottom: theme.spacing(2),
}));

export const EarningsPanel = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1.5),
  marginBottom: theme.spacing(2),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.action.hover,
  borderLeft: `3px solid ${theme.palette.primary.main}`,
}));

export const StatisticsContainer = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),
  textAlign: "center",
}));

export const MetricLabel = styled(Typography)(({ theme }) => ({
  fontSize: "0.75rem",
  color: theme.palette.text.secondary,
}));

export const MetricValue = styled(Typography)({
  fontSize: "1.25rem",
  fontWeight: 700,
  overflowWrap: "anywhere",
});
