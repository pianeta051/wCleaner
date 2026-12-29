import { Grid, Modal } from "@mui/material";
import { FC, useId, useRef, useState } from "react";

import { Customer } from "../../types/types";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { JobForm, JobFormValues } from "../JobForm/JobForm";
import { Background, ModalBox, Title, Wrapper } from "./CustomerJobModal.style";

import { useAddJob } from "../../hooks/Jobs/useAddJob";
import { useCustomerEditJob } from "../../hooks/Jobs/useEditJob";

type CustomerJobModalProps = {
  open: boolean;
  customer: Customer;
  initialValues?: JobFormValues;
  jobId?: string;
  onClose: () => void;
};

export const CustomerJobModal: FC<CustomerJobModalProps> = ({
  open,
  customer,
  jobId,
  initialValues,
  onClose,
}) => {
  const titleId = useId();
  const isEditing = Boolean(jobId);

  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    addJob,
    loading: creating,
    error: creationError,
  } = useAddJob(customer.id);

  const {
    editCustomerJob,
    loading: editing,
    error: editionError,
  } = useCustomerEditJob(customer.id, jobId);

  const error = isEditing ? editionError : creationError;

  const loading = submitting || (isEditing ? editing : creating);

  const submitHandler = async (formValues: JobFormValues): Promise<void> => {
    if (loading || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      if (jobId) {
        await editCustomerJob(formValues);
      } else {
        await addJob(formValues);
      }

      onClose();
    } catch {
      // The active mutation hook handles the error.
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const closeHandler = () => {
    if (loading || submittingRef.current) {
      return;
    }

    onClose();
  };

  return (
    <Modal open={open} onClose={closeHandler}>
      <ModalBox
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={loading}
      >
        <Wrapper container>
          <Grid size={12}>
            <Title id={titleId} variant="h4">
              {isEditing ? "Edit Job" : "New Job"}
            </Title>
          </Grid>
        </Wrapper>

        <Background>
          <JobForm
            onSubmit={submitHandler}
            onCancel={closeHandler}
            loading={loading}
            defaultValues={initialValues}
            customerId={customer.id}
          />
        </Background>

        {error && <ErrorMessage code={error} />}
      </ModalBox>
    </Modal>
  );
};
