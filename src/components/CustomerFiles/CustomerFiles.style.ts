import { styled, Box } from "@mui/material";

export const BoxField = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  height: 200,
  width: "100%",
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(1),
  backgroundColor: theme.palette.action.hover,
  color: theme.palette.text.secondary,
  boxSizing: "border-box",
}));

export const StyledImage = styled("img")(({ theme }) => ({
  display: "block",
  width: "100%",
  height: 200,
  objectFit: "contain",
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.action.hover,
}));
