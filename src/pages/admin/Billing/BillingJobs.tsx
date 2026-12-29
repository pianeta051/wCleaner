import { Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useCallback, useRef } from "react";
import { useLocation, useOutletContext } from "react-router-dom";

import { BillingJobsList } from "../../../components/Billing/BillingJobsList";
import type { Period } from "../../../components/Billing/BillingLayout/BillingLayout";

const filters = {
  all: { title: "All Jobs", isPaid: undefined },
  paid: { title: "Paid Jobs", isPaid: true },
  unpaid: { title: "Unpaid Jobs", isPaid: false },
};

export const BillingJobs = ({ filter }: { filter: keyof typeof filters }) => {
  const { start, end } = useOutletContext<Period>();
  const { title, isPaid } = filters[filter];
  const id = `${filter}-jobs`;
  const section = useRef<HTMLElement>(null);
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  // A repeated click has the same hash but a new location.
  const scrollToList = useCallback(() => {
    if (isMobile && location.hash === `#${id}`) {
      section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [id, isMobile, location]);

  return (
    <Stack
      ref={section}
      component="section"
      id={id}
      aria-labelledby={`${id}-title`}
      spacing={2}
      sx={{ scrollMarginTop: 96 }}
    >
      <Typography id={`${id}-title`} component="h2" variant="h5">
        {title}
      </Typography>
      <BillingJobsList
        start={start.format("YYYY-MM-DD")}
        end={end.format("YYYY-MM-DD")}
        isPaid={isPaid}
        onReady={scrollToList}
      />
    </Stack>
  );
};
