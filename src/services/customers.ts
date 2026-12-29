import { CustomerFormValues } from "../components/Customer/CustomerForm/CustomerForm";
import {
  Customer,
  CustomerCleaningAddress,
  DueCleaningAddress,
} from "../types/types";
import { isErrorResponse } from "./error";
import { uploadFile } from "./files";
import { NoteFormValues } from "../components/NoteForm/NoteForm";
import { get, post, put, remove } from "./dataApi";

export const isCustomer = (value: unknown): value is Customer => {
  if (typeof value !== "object" || value === null) return false;

  const v = value as Customer;

  const validFileUrls =
    typeof v.fileUrls === "undefined" ||
    (Array.isArray(v.fileUrls) &&
      v.fileUrls.every((item) => typeof item === "string"));

  return (
    typeof v.id === "string" && typeof v.name === "string" && validFileUrls
  );
};

export const isCustomerAddress = (
  value: unknown
): value is CustomerCleaningAddress => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const typedValue = value as CustomerCleaningAddress;

  if (!typedValue.id || typeof typedValue.id !== "string") {
    return false;
  }

  if (!typedValue.name || typeof typedValue.name !== "string") {
    return false;
  }

  if (!typedValue.address || typeof typedValue.address !== "string") {
    return false;
  }

  if (!typedValue.postcode || typeof typedValue.postcode !== "string") {
    return false;
  }

  if (
    typedValue.frequency !== undefined &&
    (typeof typedValue.frequency !== "object" ||
      typedValue.frequency === null ||
      typeof typedValue.frequency.value !== "number" ||
      typedValue.frequency.value <= 0 ||
      !["weeks", "months"].includes(typedValue.frequency.unit))
  ) {
    return false;
  }

  if (
    typedValue.lastCleaningDate !== undefined &&
    typeof typedValue.lastCleaningDate !== "string"
  ) {
    return false;
  }

  if (
    typedValue.dueDate !== undefined &&
    typeof typedValue.dueDate !== "string"
  ) {
    return false;
  }

  return true;
};

export const addCustomer = async (
  formValues: CustomerFormValues
): Promise<Customer> => {
  try {
    const response = await post("/customers", formValues);

    if (!isCustomer(response.customer)) {
      throw "INTERNAL_ERROR";
    }
    return response.customer;
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 409) {
        throw "EMAIL_ALREADY_EXISTS";
      }
      if (error.response.status === 400) {
        if (error.response.data?.error === "Email cannot be empty") {
          throw "EMAIL_CANNOT_BE_EMPTY";
        }
        if (error.response.data?.error === "Name cannot be empty") {
          throw "NAME_CANNOT_BE_EMPTY";
        }
      }
      if (error.response.status === 422) {
        throw "INVALID_CLEANING_FREQUENCY";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

//Soft delete for a customer

export const deleteCustomer = async (id: string): Promise<void> => {
  await remove("/customers/" + id);
};

export const deleteCustomerAddress = async (
  customerId: string,
  addressId: string
): Promise<void> => {
  try {
    await remove(`/customers/${customerId}/address/${addressId}`);
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 400) {
        if (
          error.response.data?.error === "The last address cannot be deleted"
        ) {
          throw "DELETING_LAST_ADDRESS";
        }
        if (error.response.data?.error === "This address has pending jobs") {
          throw "THIS_CUSTOMER_HAS_PENDING_JOBS";
        }
      }
    }
    throw "INTERNAL_ERROR";
  }
};

export const editCustomer = async (
  id: string,
  formValues: Partial<CustomerFormValues>
): Promise<Customer> => {
  try {
    const response = await put(`/customers/${id}`, formValues);

    if (!isCustomer(response.customer)) {
      throw "INTERNAL_ERROR";
    }

    return response.customer;
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 409) {
        if (error.response.data?.error === "Email Already Exists") {
          throw "EMAIL_ALREADY_EXISTS";
        }
        if (error.response.data?.error === "Address name already exists") {
          throw "ADDRESS_NAME_ALREADY_EXISTS";
        }
      }
      if (error.response.status === 400) {
        throw "EMAIL_CANNOT_BE_EMPTY";
      }
      if (error.response.status === 404) {
        throw "CUSTOMER_NOT_EXISTS";
      }
      if (error.response.status === 422) {
        throw "INVALID_CLEANING_FREQUENCY";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export const searchCustomers = async (
  searchInput: string
): Promise<Customer[]> => {
  const response = await get("/customers", {
    mode: "search",
    search: searchInput,
  });

  if (
    !response ||
    typeof response !== "object" ||
    !("customers" in response) ||
    !Array.isArray(response.customers) ||
    !response.customers.every(isCustomer)
  ) {
    throw "INTERNAL_ERROR";
  }

  return response.customers;
};

export const getCustomers = async (
  filters: {
    searchInput?: string;
    outcodeFilter?: string[];
  },
  pagination: {
    nextToken?: string;
    disabled?: boolean;
    limit?: number;
  }
): Promise<{
  customers: Customer[];
  nextToken?: string;
  totalCustomers: number;
}> => {
  const { searchInput, outcodeFilter } = filters;
  const { nextToken, disabled, limit = 10 } = pagination;

  try {
    const response = await get("/customers", {
      nextToken,
      limit,
      search: searchInput,
      outcodeFilter: outcodeFilter?.join(","),
      paginationDisabled: disabled ? "true" : "false",
    });

    if (
      !response ||
      typeof response !== "object" ||
      !("customers" in response) ||
      !Array.isArray(response.customers)
    ) {
      throw "INTERNAL_ERROR";
    }

    if (!response.customers.every(isCustomer)) {
      throw "INTERNAL_ERROR";
    }

    if (
      !("totalCustomers" in response) ||
      typeof response.totalCustomers !== "number"
    ) {
      throw "INTERNAL_ERROR";
    }

    return {
      customers: response.customers as Customer[],
      nextToken: response.nextToken as string | undefined,
      totalCustomers: response.totalCustomers,
    };
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const getCustomer = async (slug: string): Promise<Customer> => {
  try {
    const response = await get(`/customers/${slug}`);

    if (
      typeof response !== "object" ||
      !response ||
      !("customer" in response) ||
      typeof response.customer !== "object"
    ) {
      throw "INTERNAL_ERROR";
    }

    if (!isCustomer(response.customer)) {
      throw "INTERNAL_ERROR";
    }

    return response.customer;
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 404) {
        throw "NOT_FOUND";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export const getCustomerAddressses = async (
  customerId: string
): Promise<CustomerCleaningAddress[]> => {
  try {
    const response = await get(`/customers/${customerId}/addresses`);
    if (
      typeof response !== "object" ||
      !response ||
      !("addresses" in response) ||
      !Array.isArray(response.addresses)
    ) {
      throw "INTERNAL_ERROR";
    }
    if (!response.addresses.every(isCustomerAddress)) {
      throw "INTERNAL_ERROR";
    }
    return response.addresses;
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const getCustomerById = async (id: string): Promise<Customer> => {
  try {
    const response = await get(`/customer-by-id/${id}`);

    if (!("customer" in response) && typeof response.customer !== "object") {
      throw "INTERNAL_ERROR";
    }
    if (!isCustomer(response.customer)) {
      throw "INTERNAL_ERROR";
    }
    return response.customer;
  } catch (error) {
    if (isErrorResponse(error)) {
      if (error.response.status === 404) {
        throw "NOT_FOUND";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export const getDueCleaningAddresses = async (
  days = 7
): Promise<DueCleaningAddress[]> => {
  const response = await get("/addresses/due", {
    days,
  });

  if (!("addresses" in response) || !Array.isArray(response.addresses)) {
    throw "INTERNAL_ERROR";
  }

  return response.addresses as DueCleaningAddress[];
};

export const getOutcodes = async (): Promise<string[]> => {
  const response = await get("/outcodes");

  if (!("outcodes" in response) || !Array.isArray(response.outcodes)) {
    throw "INTERNAL_ERROR";
  }

  const outcodes = response.outcodes as string[];

  for (const code of outcodes) {
    if (typeof code !== "string" || !code.trim()) {
      throw "INTERNAL_ERROR";
    }
  }

  return outcodes;
};

export const addFile = async (file: File, path: string): Promise<string> => {
  try {
    await uploadFile(file, path);
    return path;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response?.status;
      const message = error.response?.data?.error;

      if (status === 400 && message === "Invalid file type") {
        throw "INVALID_FILE_TYPE";
      }
      if (status === 413) {
        throw "FILE_TOO_LARGE";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export const replaceCustomerFiles = async (
  customerId: string,
  fileUrls: string[]
): Promise<{ fileUrls: string[]; id: string }> => {
  try {
    const response = await put(`/customers/${customerId}/files`, { fileUrls });

    return response.customer;
  } catch (error) {
    if (isErrorResponse(error)) {
      const status = error.response?.status;
      const message = error.response?.data?.error;

      if (status === 400 && message === "Invalid file data") {
        throw "INVALID_FILE_DATA";
      }
      if (status === 404) {
        throw "CUSTOMER_NOT_FOUND";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

//CUSTOMER NOTES

export const addCustomerNote = async (
  customerId: string,
  formValues: NoteFormValues
): Promise<void> => {
  try {
    await post(`/customers/${customerId}/note`, formValues);
  } catch (error) {
    if (isErrorResponse(error)) {
      const { status, data } = error.response;

      if (status === 400) {
        if (data?.error === "Title cannot be empty") {
          throw "TITLE_CANNOT_BE_EMPTY";
        }
        if (data?.error === "Content cannot be empty") {
          throw "CONTENT_CANNOT_BE_EMPTY";
        }
      }

      if (status === 404) {
        throw "CUSTOMER_NOT_FOUND";
      }
    }

    throw "INTERNAL_ERROR";
  }
};

export const editCustomerNote = async (
  customerId: string,
  noteId: string,
  formValues: NoteFormValues
): Promise<void> => {
  try {
    await put(`/customers/${customerId}/note/${noteId}`, formValues);
  } catch (error) {
    if (isErrorResponse(error)) {
      const { status, data } = error.response;

      if (status === 400) {
        if (data?.error === "Title cannot be empty") {
          throw "TITLE_CANNOT_BE_EMPTY";
        }
        if (data?.error === "Content cannot be empty") {
          throw "CONTENT_CANNOT_BE_EMPTY";
        }
      }

      if (status === 404) {
        if (data?.error === "The customer does not exist") {
          throw "CUSTOMER_NOT_FOUND";
        }
        if (data?.error === "The note does not exist") {
          throw "NOTE_NOT_FOUND";
        }
      }
    }

    throw "INTERNAL_ERROR";
  }
};
export const deleteCustomerNote = async (
  customerId: string,
  noteId: string
): Promise<void> => {
  try {
    await remove(`/customers/${customerId}/note/${noteId}`);
  } catch {
    throw "INTERNAL_ERROR";
  }
};
