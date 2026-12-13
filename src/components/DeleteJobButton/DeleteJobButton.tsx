import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
} from "@mui/material";

import { FC, useId, useRef, useState } from "react";

import { ButtonWrapper } from "./DeleteJobButton.style";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import { useDeleteJob } from "../../hooks/Jobs/useDeleteJob";

type DeleteJobButtonProps = {
  jobId: string;
  customerId: string;
  onDelete: () => void;
};

export const DeleteJobButton: FC<DeleteJobButtonProps> = ({
  jobId,
  customerId,
  onDelete,
}) => {
  const titleId = useId();
  const descriptionId = useId();

  const deletingRef = useRef(false);

  const [openDeleteAlert, setOpenDeleteAlert] = useState(false);

  const [deleting, setDeleting] = useState(false);

  const { deleteCustomerJob, loading, error, reset } = useDeleteJob(customerId);

  const busy = loading || deleting;

  const deleteHandler = async () => {
    if (busy || deletingRef.current) {
      return;
    }

    deletingRef.current = true;
    setDeleting(true);

    try {
      await deleteCustomerJob(jobId);

      setOpenDeleteAlert(false);

      onDelete();
    } catch {
      // The mutation hook handles the error.
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const openDialog = () => {
    if (busy) {
      return;
    }

    reset();
    setOpenDeleteAlert(true);
  };

  const closeDialog = () => {
    if (busy || deletingRef.current) {
      return;
    }

    setOpenDeleteAlert(false);
    reset();
  };

  return (
    <>
      <ButtonWrapper>
        <IconButton
          type="button"
          aria-label="Delete job"
          onClick={openDialog}
          disabled={busy}
          size="small"
        >
          <DeleteOutlinedIcon />
        </IconButton>
      </ButtonWrapper>

      <Dialog
        open={openDeleteAlert}
        onClose={closeDialog}
        disableEscapeKeyDown={busy}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <DialogTitle id={titleId}>Are you sure?</DialogTitle>

        <DialogContent>
          <DialogContentText
            id={descriptionId}
            role={error ? "alert" : undefined}
            color={error ? "error" : "text.secondary"}
          >
            {error
              ? "The Job could not be deleted"
              : "After deleting this item you won't be able to undo this action."}
          </DialogContentText>
        </DialogContent>

        <DialogActions>
          <Button type="button" onClick={closeDialog} disabled={busy} autoFocus>
            Cancel
          </Button>

          <Button
            type="button"
            onClick={deleteHandler}
            loading={busy}
            disabled={busy}
            color="error"
          >
            {error ? "Retry" : "Agree"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
