import { FC, useMemo, useState } from "react";
import {
  Button,
  CircularProgress,
  Divider,
  IconButton,
  ListItem,
  ListItemIcon,
  ListItemText,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";

import { UserColor } from "../UserColor/UserColor";
import type { Job, JobAssignation, JobType } from "../../types/types";

import {
  LegendList,
  Wrapper,
  UserPerformanceContainer,
} from "./JobCalendarColorLegend.style";

import { useAuth } from "../../context/AuthContext";
import { JobTypeModal } from "../JobTypeModal/JobTypeModal";
import { useJobTypes } from "../../hooks/Jobs/useJobTypes";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { MAX_JOB_TYPES } from "../JobTypeForm/JobTypeForm";
import { DeleteJobTypeButton } from "../DeleteJobTypeButton/DeleteJobTypeButton";

import { CANCELED_COLOR, DEFAULT_COLOR } from "../JobCalendars/JobCalendars";
import { UserPerformanceSummary } from "../UserPerformance/UserPerformanceSummary/UserPerformanceSummary";

type LegendView = "users" | "jobTypes";

type JobCalendarColorLegendProps = {
  jobs: Job[];
  view?: LegendView;
  onChangeView: (view: LegendView) => void;
  myEarningsPence?: number;
  jobsLoading?: boolean;
  jobsError?: boolean;
};

export const JobCalendarColorLegend: FC<JobCalendarColorLegendProps> = ({
  jobs,
  view = "users",
  onChangeView,
  myEarningsPence,
  jobsLoading = false,
  jobsError = false,
}) => {
  const { user: currentUser, isInGroup } = useAuth();
  const isAdmin = isInGroup("Admin");

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [editingJobType, setEditingJobType] = useState<JobType | undefined>(
    undefined
  );

  const { performanceJobs, assignedUsers } = useMemo(() => {
    if (isAdmin) {
      const users = new Map<string, JobAssignation>();
      for (const job of jobs) {
        const user = job.assignedTo;
        if (user && !users.has(user.sub)) users.set(user.sub, user);
      }
      return {
        performanceJobs: jobs,
        assignedUsers: Array.from(users.values()),
      };
    }

    if (!currentUser?.userId) return { performanceJobs: [], assignedUsers: [] };

    // Both APIs omit assignedTo when returning the signed-in user's own jobs.
    const assignee: JobAssignation = {
      sub: currentUser.userId,
      name: currentUser.attributes?.name,
      email: currentUser.attributes?.email || currentUser.username,
      color: currentUser.attributes?.["custom:color"],
    };
    const ownJobs = jobs
      .filter((job) => !job.assignedTo || job.assignedTo.sub === assignee.sub)
      .map((job) => ({ ...job, assignedTo: assignee }));

    // Commission can still be due after all jobs have been reassigned.
    return {
      performanceJobs: ownJobs,
      assignedUsers: ownJobs.length || myEarningsPence ? [assignee] : [],
    };
  }, [currentUser, isAdmin, jobs, myEarningsPence]);

  const { jobTypes, error, loading, reload } = useJobTypes();

  const changeViewHandler = (
    _event: React.MouseEvent<HTMLElement>,
    nextView: LegendView | null
  ) => {
    if (nextView === "users" || nextView === "jobTypes") {
      onChangeView(nextView);
    }
  };

  const closeHandler = () => {
    setIsModalOpen(false);
    setEditingJobType(undefined);
    reload();
  };

  const newJobTypeHandler = () => {
    setIsModalOpen(true);
  };

  const editJobTypeHandler = (jobTypeId: string) => {
    const jobType = jobTypes?.find((jobType) => jobType.id === jobTypeId);

    setEditingJobType(jobType);
    setIsModalOpen(true);
  };

  const omittedColors = jobTypes?.map((type) => type.color) ?? [];

  return (
    <>
      <Wrapper>
        {isAdmin && (
          <ToggleButtonGroup
            value={view}
            exclusive
            onChange={changeViewHandler}
            aria-label="Calendar color legend"
          >
            <ToggleButton value="jobTypes">Job Types</ToggleButton>

            <ToggleButton value="users">Users</ToggleButton>
          </ToggleButtonGroup>
        )}

        {view === "users" ? (
          <LegendList>
            <ListItem disablePadding>
              <ListItemIcon>
                <UserColor color={CANCELED_COLOR} />
              </ListItemIcon>
              <ListItemText primary="Job Canceled" />
            </ListItem>
          </LegendList>
        ) : (
          <>
            {isAdmin && (jobTypes?.length ?? 0) < MAX_JOB_TYPES && (
              <Button variant="text" onClick={newJobTypeHandler}>
                New Job Type
              </Button>
            )}

            <LegendList>
              {loading ? (
                <CircularProgress />
              ) : error ? (
                <ErrorMessage code={error} />
              ) : (
                <>
                  <ListItem disablePadding>
                    <ListItemIcon>
                      <UserColor color={DEFAULT_COLOR} />
                    </ListItemIcon>

                    <ListItemText primary="No job type" />
                  </ListItem>

                  <ListItem disablePadding>
                    <ListItemIcon>
                      <UserColor color={CANCELED_COLOR} />
                    </ListItemIcon>

                    <ListItemText primary="Job Canceled" />
                  </ListItem>

                  {jobTypes?.map((jobType) => (
                    <ListItem disablePadding key={jobType.id}>
                      <ListItemIcon>
                        <UserColor color={jobType.color} />
                      </ListItemIcon>

                      <ListItemText primary={jobType.name} />

                      {isAdmin && (
                        <>
                          <IconButton
                            aria-label="edit"
                            onClick={() => editJobTypeHandler(jobType.id)}
                          >
                            <EditIcon />
                          </IconButton>

                          <DeleteJobTypeButton
                            onDelete={reload}
                            jobTypeId={jobType.id}
                          />
                        </>
                      )}
                    </ListItem>
                  ))}
                </>
              )}
            </LegendList>
          </>
        )}

        {(isAdmin ? view === "users" : Boolean(currentUser?.userId)) && (
          <>
            <Divider />

            <UserPerformanceContainer>
              <Typography variant="h6" fontWeight={700}>
                {isAdmin ? "User Performance" : "My Performance"}
              </Typography>

              <Typography variant="body2" color="text.secondary">
                Performance for the selected calendar period.
              </Typography>

              {jobsError ? (
                <Typography color="error">
                  Unable to load user performance.
                </Typography>
              ) : jobsLoading ? (
                <CircularProgress size={24} />
              ) : assignedUsers.length === 0 ? (
                <Typography color="text.secondary">
                  No assigned jobs for the selected period.
                </Typography>
              ) : (
                assignedUsers.map((user) => (
                  <UserPerformanceSummary
                    key={user.sub}
                    jobs={performanceJobs}
                    user={user}
                    myEarningsPence={
                      isAdmin ? undefined : myEarningsPence ?? null
                    }
                  />
                ))
              )}
            </UserPerformanceContainer>
          </>
        )}
      </Wrapper>

      <JobTypeModal
        open={isModalOpen}
        onClose={closeHandler}
        onSubmit={closeHandler}
        omitColors={omittedColors}
        editingJobType={editingJobType}
      />
    </>
  );
};
