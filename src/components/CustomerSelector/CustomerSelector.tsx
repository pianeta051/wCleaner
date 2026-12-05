import { FC, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  TextField,
  Typography,
} from "@mui/material";

import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import PersonAddAltIcon from "@mui/icons-material/PersonAddAlt";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SearchIcon from "@mui/icons-material/Search";

import { useNavigate } from "react-router-dom";

import { useCustomerSearch } from "../../hooks/Customers/useCustomerSearch";
import { Customer } from "../../types/types";

import {
  ModalBox,
  FormHeader,
  HeaderIcon,
  FormContent,
  FormActions,
  ContinueButton,
  EmptyState,
} from "./CustomerSelector.style";

type CustomerSelectorProps = {
  onSelectCustomer: (customer: Customer) => void;
};

export const CustomerSelector: FC<CustomerSelectorProps> = ({
  onSelectCustomer,
}) => {
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );

  const [searchInput, setSearchInput] = useState("");

  const navigate = useNavigate();

  const { customers, loading, error } = useCustomerSearch(searchInput);

  const hasNoCustomers =
    searchInput.trim() === "" &&
    !loading &&
    !error &&
    !selectedCustomer &&
    customers.length === 0;

  return (
    <ModalBox>
      <FormHeader>
        <HeaderIcon>
          <PeopleOutlineIcon />
        </HeaderIcon>

        <Box>
          <Typography variant="h6" fontWeight={700}>
            Select customer
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Step 1 · Job assignment
          </Typography>
        </Box>
      </FormHeader>

      <Divider />

      <FormContent>
        <Typography variant="body2" color="text.secondary">
          Choose the customer you would like to assign this job to.
        </Typography>

        <Autocomplete
          fullWidth
          options={customers}
          value={selectedCustomer}
          onChange={(_event, customer) => {
            setSelectedCustomer(customer);
          }}
          onInputChange={(_event, value, reason) => {
            if (reason === "input" || reason === "clear") {
              setSearchInput(value);
            }
          }}
          getOptionLabel={(customer) => customer.name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          filterOptions={(options) => options}
          loading={loading}
          loadingText="Searching customers..."
          noOptionsText={
            error ? "Could not load customers" : "No matching customers"
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Customer"
              placeholder="Search for a customer..."
              helperText="Search and select an existing customer."
              error={Boolean(error)}
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <>
                    <SearchIcon
                      fontSize="small"
                      sx={{
                        color: "text.secondary",
                        mr: 1,
                      }}
                    />
                    {params.InputProps.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    {loading && <CircularProgress color="inherit" size={18} />}
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: 2,
                  minHeight: 52,
                },
              }}
            />
          )}
        />

        {error && (
          <Alert severity="error">
            Unable to load customers. Please try again.
          </Alert>
        )}

        {hasNoCustomers && (
          <EmptyState>
            <HeaderIcon>
              <PersonAddAltIcon />
            </HeaderIcon>

            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                No customers yet
              </Typography>

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5 }}
              >
                Create your first customer before assigning a job.
              </Typography>
            </Box>

            <Button
              variant="outlined"
              startIcon={<PersonAddAltIcon />}
              onClick={() => navigate("/admin/customers")}
              sx={{
                textTransform: "none",
                borderRadius: 2,
                minHeight: 44,
              }}
            >
              Create customer
            </Button>
          </EmptyState>
        )}
      </FormContent>

      <FormActions>
        <ContinueButton
          variant="contained"
          disabled={!selectedCustomer}
          endIcon={<ArrowForwardIcon />}
          onClick={() => {
            if (selectedCustomer) {
              onSelectCustomer(selectedCustomer);
            }
          }}
        >
          Continue
        </ContinueButton>
      </FormActions>
    </ModalBox>
  );
};
