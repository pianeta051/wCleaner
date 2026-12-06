import { FC } from "react";
import dayjs from "dayjs";
import { IconButton } from "@mui/material";

import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import {
  MonthSelectorContainer,
  YearNavigation,
  YearLabel,
  MonthsContainer,
  MonthButton,
} from "./MonthSelector.style";

type MonthSelectorProps = {
  date: Date;
  onNavigate: (date: Date) => void;
};

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

export const MonthSelector: FC<MonthSelectorProps> = ({ date, onNavigate }) => {
  const currentDate = dayjs(date);

  const selectedMonth = currentDate.month();
  const selectedYear = currentDate.year();

  const handleMonthChange = (month: number) => {
    const nextDate = currentDate.startOf("month").month(month);

    onNavigate(nextDate.toDate());
  };

  const handleYearChange = (direction: -1 | 1) => {
    const nextDate = currentDate.add(direction, "year").startOf("month");

    onNavigate(nextDate.toDate());
  };

  return (
    <MonthSelectorContainer>
      <YearNavigation>
        <IconButton
          aria-label="Previous year"
          onClick={() => handleYearChange(-1)}
        >
          <ChevronLeftIcon />
        </IconButton>

        <YearLabel>{selectedYear}</YearLabel>

        <IconButton aria-label="Next year" onClick={() => handleYearChange(1)}>
          <ChevronRightIcon />
        </IconButton>
      </YearNavigation>

      <MonthsContainer>
        {MONTHS.map((month, index) => {
          const selected = index === selectedMonth;

          return (
            <MonthButton
              key={month}
              type="button"
              selected={selected}
              aria-pressed={selected}
              aria-label={currentDate
                .startOf("month")
                .month(index)
                .format("MMMM YYYY")}
              onClick={() => handleMonthChange(index)}
            >
              {month}
            </MonthButton>
          );
        })}
      </MonthsContainer>
    </MonthSelectorContainer>
  );
};
