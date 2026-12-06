import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ToolbarContainer = styled(Stack)(({ theme }) => ({
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  flexDirection: "column",
  gap: theme.spacing(1),
  marginBottom: theme.spacing(2),
}));

export const ToolbarRow = styled(Stack)(({ theme }) => ({
  width: "100%",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(1),

  [theme.breakpoints.up("md")]: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
}));

export const ToolbarTitle = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  textAlign: "center",
}));
