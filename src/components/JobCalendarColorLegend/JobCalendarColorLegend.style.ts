import { Box, List, Paper } from "@mui/material";
import { styled } from "@mui/system";

export const Wrapper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(3),
  margin: theme.spacing(2),
}));

export const LegendList = styled(List)(() => ({
  display: "flex",
  flexDirection: "column",
}));

export const UserPerformanceContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  marginTop: theme.spacing(2),
  width: "100%",
  minWidth: 0,
}));
