import styledComponents from "styled-components";
import { styled } from "@mui/material/styles";
import { Avatar, Box } from "@mui/material";

export const CalendarSection = styledComponents.div({
  display: "flex",
  flexDirection: "column",
  flex: "1 1 0",
  width: "100%",
  minWidth: 0,
});

export const CalendarWrapper = styledComponents.div({
  height: "100vh",
  width: "100%",
  minWidth: 0,
  marginTop: "16px",
});

type ChecWrapperProps = {
  isMonthlyView: boolean;
};

export const CheckWrapper = styledComponents.span<ChecWrapperProps>(
  ({ isMonthlyView }) => {
    if (isMonthlyView) {
      return {};
    }
    return {
      position: "absolute",
      top: "2px",
      right: "4px",
    };
  }
);

export const CheckCircle = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.palette.success.main,
  color: theme.palette.success.contrastText,
  height: "14px",
  width: "14px",
}));

export const CalendarEventContainer = styled(Box)({
  position: "relative",
});

type CalendarEventTitleProps = {
  isMonthView: boolean;
  isMobile: boolean;
};

export const CalendarEventTitle = styled(Box, {
  shouldForwardProp: (prop) => prop !== "isMonthView" && prop !== "isMobile",
})<CalendarEventTitleProps>(({ isMonthView, isMobile }) => ({
  fontSize: isMonthView ? (isMobile ? "0.65rem" : "0.8rem") : "0.9rem",

  lineHeight: isMonthView ? 1.2 : 1.3,
  whiteSpace: isMonthView ? "nowrap" : "normal",
  overflow: "hidden",
  textOverflow: "ellipsis",
}));
