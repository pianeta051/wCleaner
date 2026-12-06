import { styled, Box, Button, Autocomplete } from "@mui/material";

export const ModalBox = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  width: "100%",
  maxWidth: 600,
  minWidth: 0,
  boxSizing: "border-box",
  margin: "0 auto",
  padding: theme.spacing(2.5),
  gap: theme.spacing(3),

  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(4),
  },
}));

export const FormHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: theme.spacing(2),

  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    alignItems: "center",
  },
}));

export const HeaderIcon = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 48,
  height: 48,
  flexShrink: 0,
  borderRadius: theme.spacing(1),
  backgroundColor: theme.palette.action.selected,
  color: theme.palette.primary.main,
}));

export const FormContent = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  width: "100%",
  minWidth: 0,
}));

export const FormActions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  paddingTop: theme.spacing(2),
  borderTop: `1px solid ${theme.palette.divider}`,

  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
  },
}));

export const ContinueButton = styled(Button)(({ theme }) => ({
  minHeight: 46,
  minWidth: 140,
  padding: theme.spacing(1.25, 3),
  borderRadius: theme.spacing(1),
  textTransform: "none",
  fontWeight: 600,
  boxShadow: "none",

  "&:hover": {
    boxShadow: "none",
  },

  [theme.breakpoints.down("sm")]: {
    width: "100%",
  },
}));

export const EmptyState = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  gap: theme.spacing(2),
  padding: theme.spacing(3),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: theme.spacing(1),
  backgroundColor: theme.palette.action.hover,
}));

export const SkeletonWrapper = styled(Box)(({ theme }) => ({
  width: "100%",
  maxWidth: 600,
  boxSizing: "border-box",
  padding: theme.spacing(2),

  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(4),
  },
}));
