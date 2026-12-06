import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ToolbarRow = styled(Stack)(({ theme }) => ({
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(1),
  marginBottom: theme.spacing(2),

  [theme.breakpoints.up("md")]: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
}));

export const ToolbarTitle = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  textAlign: "center",
}));
