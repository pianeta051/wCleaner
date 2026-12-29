import { Grid, Modal } from "@mui/material";
import { FC, useState } from "react";

import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { UserForm, UserFormValues } from "../UserForm/UserForm";
import {
  Background,
  ModalContent,
  Title,
  Wrapper,
  ModalViewport,
} from "./EditUserModal.style";
import { updateUser, User } from "../../services/authentication";
import { ErrorCode, isErrorCode } from "../../services/error";

type EditUserModalProps = {
  open: boolean;
  onClose: () => void;
  user: User;
};

export const EditUserModal: FC<EditUserModalProps> = ({
  open,
  onClose,
  user,
}) => {
  const [error, setError] = useState<ErrorCode | null>(null);
  const [loading, setLoading] = useState(false);

  const submitHandler = (values: UserFormValues) => {
    setLoading(true);
    updateUser(user.id, values)
      .then(() => {
        setLoading(false);
        onClose();
      })
      .catch((error) => {
        setLoading(false);
        if (isErrorCode(error)) setError(error);
        else setError("INTERNAL_ERROR");
      });
  };

  const initialValues: UserFormValues = {
    email: user.email,
    commissionPercentage: user.commissionPercentage ?? 0,
    password: "",
    color: user.color ?? "#f44336",
    name: user.name ?? "",
  };

  const closeHandler = () => {
    setError(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={closeHandler}>
      <ModalViewport
        onClick={(e) => {
          if (e.target === e.currentTarget) closeHandler();
        }}
      >
        <ModalContent onClick={(e) => e.stopPropagation()}>
          <Wrapper container>
            <Grid size={12}>
              <Title variant="h4">Edit User</Title>
            </Grid>
          </Wrapper>

          <Background>
            <UserForm
              onSubmit={submitHandler}
              onCancel={closeHandler}
              initialValues={initialValues}
              loading={loading}
              isUpdate
            />
          </Background>

          {error && <ErrorMessage code={error} />}
        </ModalContent>
      </ModalViewport>
    </Modal>
  );
};
