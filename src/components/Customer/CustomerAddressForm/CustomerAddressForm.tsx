import { FC, useId } from "react";
import {
  Button,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import { AddressDeleteButton, Field } from "../CustomerForm/CustomerForm.style";
import dayjs from "dayjs";
import CloseIcon from "@mui/icons-material/Close";

export type CleaningFrequencyUnit = "weeks" | "months";

export type CustomerAddressFormValues = {
  name: string;
  address: string;
  postcode: string;
  id?: string;
  frequency?: {
    value: number;
    unit: CleaningFrequencyUnit;
  };
  dueDate?: string;
};

type CustomerAddressFormProps = {
  onChange?: (formValues: CustomerAddressFormValues) => void;
  value?: CustomerAddressFormValues;
  onBlur?: () => void;
  errors?: {
    name?: string;
    address?: string;
    postcode?: string;
    frequency?: string;
  };
  disabled?: boolean;
};

const EMPTY_ADDRESS: CustomerAddressFormValues = {
  name: "",
  address: "",
  postcode: "",
};

export const CustomerAddressForm: FC<CustomerAddressFormProps> = ({
  onChange,
  value,
  onBlur,
  errors,
  disabled = false,
}) => {
  const frequencyUnitLabelId = useId();

  const hasFrequency = !!value?.frequency;

  const changeHandler: React.ChangeEventHandler<HTMLInputElement> = (event) => {
    const fieldChanged = event.target.name as keyof CustomerAddressFormValues;

    onChange?.({
      ...(value ?? EMPTY_ADDRESS),
      [fieldChanged]: event.target.value,
    });
  };

  const frequencyValueChangeHandler: React.ChangeEventHandler<
    HTMLInputElement
  > = (event) => {
    const frequencyValue = Number(event.target.value);

    onChange?.({
      ...(value ?? EMPTY_ADDRESS),
      frequency: {
        value: frequencyValue,
        unit: value?.frequency?.unit ?? "weeks",
      },
    });
  };

  const frequencyUnitChangeHandler = (unit: CleaningFrequencyUnit) => {
    if (!value?.frequency) {
      return;
    }

    onChange?.({
      ...value,
      frequency: {
        ...value.frequency,
        unit,
      },
    });
  };

  const addFrequencyHandler = () => {
    onChange?.({
      ...(value ?? EMPTY_ADDRESS),
      frequency: {
        value: 6,
        unit: "weeks",
      },
    });
  };

  const removeFrequencyHandler = () => {
    const currentValue = {
      ...(value ?? EMPTY_ADDRESS),
    };

    delete currentValue.frequency;

    onChange?.(currentValue);
  };

  return (
    <Grid container spacing={2}>
      <Grid size={12}>
        <Field
          name="name"
          label="Name"
          type="text"
          fullWidth
          disabled={disabled}
          onChange={changeHandler}
          onBlur={onBlur}
          value={value?.name ?? ""}
          error={!!errors?.name}
          helperText={errors?.name}
        />
      </Grid>

      <Grid size={12}>
        <Field
          name="address"
          label="Address"
          type="text"
          fullWidth
          disabled={disabled}
          onChange={changeHandler}
          onBlur={onBlur}
          value={value?.address ?? ""}
          error={!!errors?.address}
          helperText={errors?.address}
        />
      </Grid>

      <Grid size={12}>
        <Field
          name="postcode"
          label="Postcode"
          type="text"
          fullWidth
          disabled={disabled}
          onChange={changeHandler}
          onBlur={onBlur}
          value={value?.postcode ?? ""}
          error={!!errors?.postcode}
          helperText={errors?.postcode}
        />
      </Grid>

      {hasFrequency ? (
        <Grid size={12}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 5 }}>
              <Field
                name="frequencyValue"
                label="Cleaning frequency"
                type="number"
                fullWidth
                disabled={disabled}
                value={value?.frequency?.value ?? ""}
                onChange={frequencyValueChangeHandler}
                onBlur={onBlur}
                error={!!errors?.frequency}
                helperText={errors?.frequency}
                slotProps={{
                  htmlInput: {
                    min: 1,
                    step: 1,
                  },
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 5 }}>
              <FormControl fullWidth disabled={disabled || !value?.frequency}>
                <InputLabel id={frequencyUnitLabelId}>
                  Frequency unit
                </InputLabel>

                <Select
                  labelId={frequencyUnitLabelId}
                  label="Frequency unit"
                  value={value?.frequency?.unit ?? "weeks"}
                  onChange={(event) =>
                    frequencyUnitChangeHandler(
                      event.target.value as CleaningFrequencyUnit
                    )
                  }
                >
                  <MenuItem value="weeks">Weeks</MenuItem>
                  <MenuItem value="months">Months</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12, sm: 2 }}>
              <AddressDeleteButton
                size="small"
                type="button"
                disabled={disabled}
                aria-label="Remove cleaning frequency"
                onClick={removeFrequencyHandler}
              >
                <CloseIcon />
              </AddressDeleteButton>
            </Grid>

            {value?.id && (
              <Grid size={12}>
                <Typography variant="body2" color="text.secondary">
                  Due date:{" "}
                  {value.dueDate
                    ? dayjs(value.dueDate).format("DD MMM YYYY")
                    : "Not scheduled"}
                </Typography>
              </Grid>
            )}
          </Grid>
        </Grid>
      ) : (
        <Button
          variant="text"
          type="button"
          disabled={disabled}
          onClick={addFrequencyHandler}
        >
          Add frequency
        </Button>
      )}
    </Grid>
  );
};
