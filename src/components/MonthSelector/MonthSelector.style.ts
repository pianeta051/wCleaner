import { Box, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export const MonthSelectorContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  gap: theme.spacing(1),
  padding: theme.spacing(2, 1),
  backgroundColor: theme.palette.background.paper,
}));

export const YearNavigation = styled(Box)({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
});

export const YearLabel = styled(Typography)({
  fontSize: "1.1rem",
  fontWeight: 700,
});

export const MonthsContainer = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
  gap: theme.spacing(0.5),

  [theme.breakpoints.up("lg")]: {
    gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
  },
}));

export const MonthButton = styled("button", {
  shouldForwardProp: (prop) => prop !== "selected",
})<{ selected: boolean }>(({ theme, selected }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 0,
  minHeight: 44,
  padding: theme.spacing(1, 0),
  border: "none",
  borderRadius: theme.shape.borderRadius,
  cursor: "pointer",
  fontFamily: theme.typography.fontFamily,
  fontSize: "0.75rem",
  fontWeight: selected ? 700 : 500,

  backgroundColor: selected ? theme.palette.primary.main : "transparent",

  color: selected
    ? theme.palette.primary.contrastText
    : theme.palette.text.primary,

  "&:hover": {
    backgroundColor: selected
      ? theme.palette.primary.dark
      : theme.palette.action.hover,
  },

  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
  },
}));
