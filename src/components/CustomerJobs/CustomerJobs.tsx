import { FC, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Box,
  Accordion,
  AccordionSummary,
  Typography,
  AccordionDetails,
  Chip,
} from "@mui/material";

import { Wrapper, Title, HeaderRow } from "./CustomerJobs.style";

import { CustomerJobModal } from "../CustomerJobModal/CustomerJobModal";
import { EmptyJobs } from "../EmptyJobs/EmptyJobs";
import { JobsTable } from "../JobTable/JobsTable";
import { Customer, JobFilters } from "../../types/types";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { useCustomerJobs } from "../../hooks/Jobs/useCustomerJobs";
import { CustomerJobsFilters } from "../CustomerJobsFilters/CustomerJobsFilters";
import { useAuth } from "../../context/AuthContext";
import { transformToFormValues } from "../../helpers/job";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";

import dayjs from "dayjs";
import { useSearchParams } from "react-router-dom";

type CustomerJobsProps = {
  customer: Customer;
};

export const CustomerJobs: FC<CustomerJobsProps> = ({ customer }) => {
  const [modalOpen, setModalOpen] = useState(false);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);

  const [filters, setFilters] = useState<JobFilters>({});

  const [filtersVersion, setFiltersVersion] = useState(0);

  const [searchParams] = useSearchParams();

  const { user } = useAuth();

  const jobId = searchParams.get("jobId");

  const {
    customerJobs,
    error,
    loading,
    reload,
    moreToLoad,
    loadMore,
    loadingMore,
    isValidating,
  } = useCustomerJobs(customer.id, filters, "desc");

  const filtersCount = Object.values(filters).filter(
    (value) => value !== undefined && value !== null && value !== ""
  ).length;

  const sortedJobs = [...customerJobs].sort(
    (a, b) =>
      dayjs(`${b.date}T${b.startTime}`).valueOf() -
      dayjs(`${a.date}T${a.startTime}`).valueOf()
  );

  const editingJob = editingJobId
    ? customerJobs.find((job) => job.id === editingJobId)
    : undefined;

  const handleFiltersChange = (newFilters: JobFilters) => {
    setFilters(newFilters);
  };

  const handleClearFilters = () => {
    setFilters({});
  };

  const resetAllFilters = () => {
    setFilters({});
    setFiltersVersion((current) => current + 1);
  };

  const closeHandler = () => {
    setModalOpen(false);
    setEditingJobId(null);

    void reload();
  };

  const openHandler = (id?: string) => {
    setEditingJobId(id ?? null);
    setModalOpen(true);
  };

  const retryHandler = () => {
    void reload();
  };

  return (
    <Wrapper>
      <Title variant="h2">Jobs</Title>

      <HeaderRow>
        <Button
          startIcon={<AddIcon />}
          onClick={() => openHandler()}
          variant="contained"
          sx={{ width: { xs: "100%", sm: "auto" } }}
        >
          New Job
        </Button>
      </HeaderRow>

      <Accordion sx={{ marginBottom: "30px" }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography component="span">
            Filters{" "}
            {filtersCount > 0 && (
              <Chip
                label={`${filtersCount}`}
                aria-label={`${filtersCount} active filters`}
                size="small"
              />
            )}
          </Typography>
        </AccordionSummary>

        <AccordionDetails>
          <CustomerJobsFilters
            key={`${customer.id}-${filtersVersion}`}
            customerId={customer.id}
            onChange={handleFiltersChange}
            onClear={handleClearFilters}
          />
        </AccordionDetails>
      </Accordion>

      {loading && customerJobs.length === 0 ? (
        <Box display="flex" justifyContent="center" py={4}>
          <CircularProgress aria-label="Loading jobs" />
        </Box>
      ) : error && customerJobs.length === 0 ? (
        <>
          <ErrorMessage code={error} />

          <Box textAlign="center" mt={2}>
            <Button
              variant="outlined"
              onClick={retryHandler}
              disabled={isValidating}
            >
              Retry
            </Button>
          </Box>
        </>
      ) : customerJobs.length === 0 ? (
        filtersCount > 0 ? (
          <>
            <Alert severity="info">No jobs match the selected filters.</Alert>

            <Box textAlign="center" mt={2}>
              <Button variant="outlined" onClick={resetAllFilters}>
                Reset filters
              </Button>
            </Box>
          </>
        ) : (
          <EmptyJobs onCreateNew={() => openHandler()} />
        )
      ) : (
        <JobsTable
          jobs={sortedJobs}
          jobIdSelected={jobId}
          customer={customer}
          onEditClick={openHandler}
          onDelete={reload}
        />
      )}

      {error && customerJobs.length > 0 && (
        <Box mt={2}>
          <Alert severity="error">
            Could not refresh or load additional jobs.
          </Alert>

          <Box textAlign="center" mt={2}>
            <Button
              variant="outlined"
              onClick={retryHandler}
              disabled={isValidating}
            >
              Retry
            </Button>
          </Box>
        </Box>
      )}

      {moreToLoad && !error && (
        <Box textAlign="center" mt={2}>
          <Button
            variant="outlined"
            onClick={loadMore}
            disabled={loading || loadingMore || isValidating}
            startIcon={
              loadingMore ? (
                <CircularProgress size={16} aria-label="Loading more jobs" />
              ) : undefined
            }
          >
            {loadingMore ? "Loading..." : "Load more"}
          </Button>
        </Box>
      )}

      {modalOpen && (
        <CustomerJobModal
          customer={customer}
          open={modalOpen}
          onClose={closeHandler}
          jobId={editingJobId ?? undefined}
          initialValues={
            editingJob
              ? {
                  ...transformToFormValues(editingJob),
                  assignedTo:
                    editingJob.assignedTo?.sub ?? user?.username ?? "",
                }
              : undefined
          }
        />
      )}
    </Wrapper>
  );
};
