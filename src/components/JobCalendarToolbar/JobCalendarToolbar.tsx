import { FC } from "react";
import {
  Button,
  ButtonGroup,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";

import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import {
  Navigate,
  Views,
  type NavigateAction,
  type View,
} from "react-big-calendar";

import {
  ToolbarContainer,
  ToolbarRow,
  ToolbarTitle,
} from "./JobCalendarToolbar.style";

import { MobileWeekSelector } from "../MobileWeekSelector/MobileWeekSelector";
import { MonthSelector } from "../MonthSelector/MonthSelector";

type JobCalendarToolbarProps = {
  label: string;
  date: Date;
  view: View;
  views: View[];
  onNavigate: (action: NavigateAction) => void;
  onView: (view: View) => void;
  onDateChange: (date: Date) => void;
};

export const JobCalendarToolbar: FC<JobCalendarToolbarProps> = ({
  label,
  date,
  view,
  views,
  onNavigate,
  onView,
  onDateChange,
}) => {
  const handleViewChange = (
    _event: React.MouseEvent<HTMLElement>,
    nextView: View | null
  ) => {
    if (nextView) {
      onView(nextView);
    }
  };

  return (
    <ToolbarContainer>
      <ToolbarRow>
        <ButtonGroup aria-label="Calendar navigation">
          <Button
            aria-label="Previous"
            onClick={() => onNavigate(Navigate.PREVIOUS)}
          >
            <ChevronLeftIcon fontSize="small" />
          </Button>

          <Button onClick={() => onNavigate(Navigate.TODAY)}>Today</Button>

          <Button aria-label="Next" onClick={() => onNavigate(Navigate.NEXT)}>
            <ChevronRightIcon fontSize="small" />
          </Button>
        </ButtonGroup>

        <ToolbarTitle variant="subtitle1" aria-live="polite">
          {label}
        </ToolbarTitle>

        <ToggleButtonGroup
          exclusive
          value={view}
          aria-label="Calendar view"
          onChange={handleViewChange}
        >
          {views.map((calendarView) => (
            <ToggleButton
              key={calendarView}
              value={calendarView}
              sx={{ textTransform: "capitalize" }}
            >
              {calendarView}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </ToolbarRow>

      {view === Views.DAY && (
        <MobileWeekSelector date={date} onNavigate={onDateChange} />
      )}

      {view === Views.MONTH && (
        <MonthSelector date={date} onNavigate={onDateChange} />
      )}
    </ToolbarContainer>
  );
};
