import {
  Box,
  Button,
  CardActions,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import EditIcon from "@mui/icons-material/Edit";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import dayjs from "dayjs";
import React, { FC } from "react";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useJobTypeGetter } from "../../hooks/Jobs/useJobTypeGetter";
import { theme } from "../../theme";
import { Customer, Job, JobStatus } from "../../types/types";
import { DeleteJobButton } from "../DeleteJobButton/DeleteJobButton";
import {
  CardActionsSx,
  JobCard,
  JobCardLink,
  LinkStyle,
  PaymentChip,
  StatusChip,
  TableCellWrap,
} from "./JobTable.style";

type Props = {
  jobs: Job[];
  customer?: Customer;
  jobIdSelected?: string | null;
  onEditClick?: (jobId: string) => void;
  onDelete?: () => void;
  compact?: boolean;
};

export const JobsTable: FC<Props> = ({
  jobs,
  customer,
  jobIdSelected,
  onEditClick,
  onDelete,
  compact,
}) => {
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const { isInGroup } = useAuth();
  const isAdmin = isInGroup("Admin");
  const jobTypeGetter = useJobTypeGetter();

  const showActions = Boolean(customer && onEditClick && onDelete);

  const assignedToText = (job: Job): React.ReactNode => {
    if (!job.assignedTo) {
      return "Not assigned";
    }

    const { name, email } = job.assignedTo;
    return name ? name : email;
  };

  const jobTypeName = (job: Job) =>
    job.jobTypeId ? jobTypeGetter(job.jobTypeId)?.name ?? "None" : "None";

  const jobUrl = (job: Job) => {
    const slug = (customer ?? job.customer)?.slug;

    return slug ? `/admin/customers/${slug}/jobs/${job.id}` : undefined;
  };

  const formatPrice = (price?: number | string | null) => {
    if (price === null || price === undefined || price === "") {
      return "—";
    }

    const numericPrice = Number(price);

    if (Number.isNaN(numericPrice)) {
      return `£${price}`;
    }

    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(numericPrice);
  };

  const getJobStatus = (status?: JobStatus): JobStatus => {
    return status ?? "pending";
  };

  const getStatusLabel = (status?: JobStatus) => {
    switch (status) {
      case "completed":
        return "Completed";

      case "cancelled":
        return "Cancelled";

      case "pending":
      default:
        return "Pending";
    }
  };

  const getPaymentLabel = (paymentMethod?: Job["paymentMethod"]) => {
    switch (paymentMethod) {
      case "cash":
        return "Cash";

      case "bank_transfer":
        return "Bank transfer";

      case "paypal":
        return "PayPal";

      case "cheque":
        return "Cheque";

      case "none":
      default:
        return "No payment";
    }
  };

  const hasPaymentMethod = (paymentMethod?: Job["paymentMethod"]) => {
    return !!paymentMethod && paymentMethod !== "none";
  };

  if (isMobile || compact) {
    return (
      <Stack spacing={2}>
        {jobs.map((job) => {
          const selected = jobIdSelected === job.id;
          const status = getJobStatus(job.status);
          const url = jobUrl(job);

          const content = (
            <CardContent sx={{ pb: 1.5 }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                gap={2}
              >
                <Typography variant="h6" fontWeight={900}>
                  {dayjs(job.date).format("ddd MMM D, YYYY")}
                </Typography>

                <Chip
                  size="small"
                  variant="outlined"
                  label={jobTypeName(job)}
                />
              </Stack>

              {!customer && (
                <Typography variant="body2" color="text.secondary">
                  {job.customer?.name ?? "—"}
                </Typography>
              )}

              <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1.5 }}>
                <StatusChip
                  size="small"
                  $status={status}
                  label={getStatusLabel(status)}
                />

                <PaymentChip
                  size="small"
                  $empty={!hasPaymentMethod(job.paymentMethod)}
                  label={getPaymentLabel(job.paymentMethod)}
                />
              </Stack>

              <Stack direction="row" gap={1.25} sx={{ mt: 1.5 }}>
                <AccessTimeOutlinedIcon fontSize="small" />

                <Typography variant="body2" color="text.secondary">
                  <strong>Start:</strong> {job.startTime || "—"}
                  <Box component="span" sx={{ mx: 1 }}>
                    •
                  </Box>
                  <strong>End:</strong> {job.endTime || "—"}
                </Typography>
              </Stack>

              <Stack direction="row" gap={1.25} sx={{ mt: 1 }}>
                <LocationOnOutlinedIcon fontSize="small" />

                <Typography variant="body2" color="text.secondary">
                  {job.address || "—"} {job.postcode || ""}
                </Typography>
              </Stack>

              <Divider sx={{ my: 1.5 }} />

              <Stack spacing={1}>
                <Stack direction="row" justifyContent="space-between" gap={2}>
                  <Typography variant="body2" color="text.secondary">
                    Price
                  </Typography>

                  <Typography variant="body2" fontWeight={700}>
                    {formatPrice(job.price)}
                  </Typography>
                </Stack>

                {isAdmin && (
                  <Stack direction="row" gap={1.25} alignItems="flex-start">
                    <PersonOutlineOutlinedIcon fontSize="small" />

                    <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Assigned to
                      </Typography>

                      <Typography
                        variant="body2"
                        sx={{ wordBreak: "break-word" }}
                      >
                        {assignedToText(job)}
                      </Typography>
                    </Stack>
                  </Stack>
                )}
              </Stack>
            </CardContent>
          );

          return (
            <JobCard
              key={job.id}
              variant="outlined"
              $selected={selected}
              data-job-id={job.id}
              data-selected={selected}
            >
              {url ? (
                <JobCardLink to={url} style={LinkStyle}>
                  {content}
                </JobCardLink>
              ) : (
                content
              )}

              {(url || showActions) && (
                <CardActions {...CardActionsSx}>
                  {url && (
                    <Button
                      component={RouterLink}
                      to={url}
                      variant="contained"
                      size="small"
                    >
                      Open
                    </Button>
                  )}

                  {showActions && customer && onDelete && (
                    <Stack direction="row" gap={1} alignItems="center">
                      <IconButton
                        size="small"
                        onClick={() => onEditClick?.(job.id)}
                        aria-label="edit job"
                      >
                        <EditIcon />
                      </IconButton>

                      <DeleteJobButton
                        jobId={job.id}
                        customerId={customer.id}
                        onDelete={onDelete}
                      />
                    </Stack>
                  )}
                </CardActions>
              )}
            </JobCard>
          );
        })}
      </Stack>
    );
  }

  return (
    <TableContainer component={Grid} sx={{ overflowX: "auto" }}>
      <Table stickyHeader sx={{ minWidth: isAdmin ? 1250 : 1050 }}>
        <TableHead>
          <TableRow>
            <TableCellWrap align="left">Date</TableCellWrap>
            {!customer && <TableCellWrap align="left">Customer</TableCellWrap>}
            <TableCellWrap align="right">Start</TableCellWrap>
            <TableCellWrap align="right">End</TableCellWrap>
            <TableCellWrap align="left">Address</TableCellWrap>
            <TableCellWrap align="right">Price</TableCellWrap>
            {isAdmin && <TableCellWrap align="left">Assigned to</TableCellWrap>}
            <TableCellWrap align="left">Type</TableCellWrap>
            <TableCellWrap align="center">Status</TableCellWrap>
            <TableCellWrap align="center">Payment</TableCellWrap>
            {showActions && (
              <TableCellWrap align="right">Actions</TableCellWrap>
            )}
          </TableRow>
        </TableHead>

        <TableBody>
          {jobs.map((job) => {
            const status = getJobStatus(job.status);
            const url = jobUrl(job);
            const dateLabel = dayjs(job.date).format("ddd MMM D, YYYY");

            return (
              <TableRow
                key={job.id}
                data-job-id={job.id}
                data-selected={jobIdSelected === job.id}
                hover
                sx={
                  jobIdSelected === job.id
                    ? { backgroundColor: "#e3f2fd" }
                    : undefined
                }
              >
                <TableCell align="left">
                  {url ? (
                    <Link
                      component={RouterLink}
                      to={url}
                      underline="hover"
                      style={LinkStyle}
                    >
                      {dateLabel}
                    </Link>
                  ) : (
                    dateLabel
                  )}
                </TableCell>

                {!customer && (
                  <TableCell align="left">
                    {job.customer?.name ?? "—"}
                  </TableCell>
                )}

                <TableCell align="right">{job.startTime || "—"}</TableCell>
                <TableCell align="right">{job.endTime || "—"}</TableCell>

                <TableCell align="left">
                  {job.address || "—"}
                  {job.postcode ? ` ${job.postcode}` : ""}
                </TableCell>

                <TableCell align="right">{formatPrice(job.price)}</TableCell>

                {isAdmin && (
                  <TableCell align="left">{assignedToText(job)}</TableCell>
                )}

                <TableCell align="left">{jobTypeName(job)}</TableCell>

                <TableCell align="center">
                  <StatusChip
                    size="small"
                    $status={status}
                    label={getStatusLabel(status)}
                  />
                </TableCell>

                <TableCell align="center">
                  <PaymentChip
                    size="small"
                    $empty={!hasPaymentMethod(job.paymentMethod)}
                    label={getPaymentLabel(job.paymentMethod)}
                  />
                </TableCell>

                {showActions && customer && onDelete && (
                  <TableCell align="right">
                    <Stack direction="row" justifyContent="flex-end" gap={1}>
                      <IconButton
                        size="small"
                        onClick={() => onEditClick?.(job.id)}
                        aria-label="edit job"
                      >
                        <EditIcon />
                      </IconButton>

                      <DeleteJobButton
                        jobId={job.id}
                        customerId={customer.id}
                        onDelete={onDelete}
                      />
                    </Stack>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};
