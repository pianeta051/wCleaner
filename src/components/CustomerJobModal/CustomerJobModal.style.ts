import { styled, Box, Paper, Grid, Typography } from "@mui/material";

export const ModalBox = styled(Box)(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: "calc(100% - 32px)",
  maxWidth: 640,
  maxHeight: "calc(100dvh - 32px)",
  overflowY: "auto",
  outline: "none",
  borderRadius: theme.shape.borderRadius,

  [theme.breakpoints.down("md")]: {
    width: "100%",
    maxWidth: "100%",
    maxHeight: "100dvh",
  },
}));

export const Background = styled(Paper)(() => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "1rem",
}));

export const Wrapper = styled(Grid)(() => ({
  width: "100%",
  paddingTop: "10px",
  paddingBottom: "10px",
}));

export const Title = styled(Typography)(() => ({
  textAlign: "center",
}));
