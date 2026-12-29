import {
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

import { useBillingSummary } from "../../hooks/billing/useBillingSummary";

type PaidJobsCardProps = {
  start: string;
  end: string;
  to: string;
};

export const PaidJobsCard = ({ start, end, to }: PaidJobsCardProps) => {
  const { totalPaidJobs, loading, error } = useBillingSummary({ start, end });

  const formattedTotal = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(totalPaidJobs);

  return (
    <Card variant="outlined">
      <CardActionArea component={RouterLink} to={to} sx={{ height: "100%" }}>
        <CardContent>
          <CheckCircleOutlineIcon color="success" />

          <Typography variant="h6">Paid</Typography>

          {loading ? (
            <CircularProgress size={24} />
          ) : error ? (
            <Typography color="error">
              Unable to load billing summary
            </Typography>
          ) : (
            <Typography variant="h4" fontWeight="bold">
              {formattedTotal}
            </Typography>
          )}
        </CardContent>
      </CardActionArea>
    </Card>
  );
};
