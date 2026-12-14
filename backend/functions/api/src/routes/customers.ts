import { Router } from "express";
import {
  addCustomerAddress,
  editAddress,
  getCleaningAddresses,
  updateDueDateForAddress,
  validateNewAddress,
} from "../db/addresses";
import {
  addCustomer,
  deleteCustomer,
  editCustomer,
  getActiveCustomersCount,
  getCustomerById,
  getCustomerBySlug,
  getCustomers,
} from "../db/customers";
import { withMessages } from "../errors";
import { requireAdmin, str } from "../http";
import { mapCleaningAddress, mapCustomer } from "../mappers";
import { generateToken, parseToken } from "../token";
import type { CleaningAddressChanges, NewCleaningAddress } from "../types";

type AddressBody = { id?: string };

export const customersRouter = Router();

customersRouter.get("/customers", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const nextToken = str(req.query.nextToken);
  const limitParameter = str(req.query.limit);
  const limit = limitParameter ? +limitParameter : 100;

  const search = str(req.query.search);
  if (req.query.mode === "search") {
    const searchInput = typeof search === "string" ? search.trim() : "";

    const { items: searchResults } = await getCustomers(
      { searchInput },
      { limit: 10, firstPageOnly: true }
    );

    res.json({ customers: searchResults.map(mapCustomer) });
    return;
  }

  const outcodeFilterParameter = str(req.query.outcodeFilter);
  const outcodeFilter = outcodeFilterParameter
    ? outcodeFilterParameter
        .split(",")
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean)
    : undefined;

  const paginationEnabled = req.query.paginationDisabled !== "true";

  const exclusiveStartKey =
    nextToken && typeof nextToken === "string" && nextToken.trim().length
      ? parseToken(nextToken)
      : undefined;

  const [{ items, lastEvaluatedKey }, totalCustomers] = await Promise.all([
    getCustomers(
      { searchInput: search, outcodeFilter },
      { exclusiveStartKey, limit, enabled: paginationEnabled }
    ),
    getActiveCustomersCount(),
  ]);

  const customers = items.map(mapCustomer);

  const responseToken = generateToken(lastEvaluatedKey);
  res.json({
    customers,
    nextToken: responseToken,
    totalCustomers,
  });
});

customersRouter.get("/customers/:slug", async function (req, res) {
  const slug = req.params.slug;
  const customerFromDb = await getCustomerBySlug(slug);

  if (!customerFromDb || customerFromDb.status.S === "deleted") {
    res.status(404).json({ message: "This customer does not exist" });
    return;
  }

  const customer = mapCustomer(customerFromDb);
  const cleaningAddresses = await getCleaningAddresses(customer.id);

  res.json({
    customer: {
      ...customer,
      cleaningAddresses: cleaningAddresses.map(mapCleaningAddress),
    },
  });
});

customersRouter.get("/customer-by-id/:id", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const id = req.params.id;
  const customerFromDb = await getCustomerById(id);

  if (!customerFromDb || customerFromDb.status.S === "deleted") {
    res.status(404).json({ message: "This customer does not exist" });
    return;
  }
  const customer = mapCustomer(customerFromDb);
  res.json({ customer });
});

customersRouter.post("/customers", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const cleaningAddresses: NewCleaningAddress[] =
    req.body.cleaningAddresses ?? [];
  const rethrow = withMessages({
    EMAIL_ALREADY_EXISTS: "Email Already Exists",
    NAME_CANNOT_BE_EMPTY: "Name cannot be empty",
    INVALID_ADDRESS: "One of the cleaning addresses is invalid",
    INVALID_CLEANING_FREQUENCY: "Invalid cleaning frequency",
  });
  try {
    cleaningAddresses.forEach(validateNewAddress);
    const createdCustomer = await addCustomer(req.body);
    for (const cleaningAddress of cleaningAddresses) {
      await addCustomerAddress(createdCustomer.id, cleaningAddress);
    }
    res.json({ customer: createdCustomer });
  } catch (error) {
    rethrow(error);
  }
});

customersRouter.put("/customers/:id", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const id = req.params.id;
  const { cleaningAddresses = [], ...customer } = req.body;
  const rethrow = withMessages({
    NOT_EXISTING_CUSTOMER: "Not existing customer",
    DUPLICATED_ADDRESS_NAME: "Address name already exists",
    INVALID_CLEANING_FREQUENCY: "Invalid cleaning frequency",
  });
  try {
    const editedCustomer = await editCustomer(id, customer);
    const newAddresses = cleaningAddresses.filter(
      (address: AddressBody) => !address.id
    );
    for (const newAddress of newAddresses) {
      await addCustomerAddress(editedCustomer.id, newAddress);
    }
    const addressesToBeUpdated = cleaningAddresses.filter(
      (address: AddressBody) => address.id
    );
    await Promise.all(
      addressesToBeUpdated.map(async (address: CleaningAddressChanges) => {
        await editAddress(editedCustomer.id, address);
        await updateDueDateForAddress(editedCustomer.id, address.id);
      })
    );
    const editedCleaningAddresses = await getCleaningAddresses(
      editedCustomer.id
    );

    res.json({
      customer: {
        ...editedCustomer,
        cleaningAddresses: editedCleaningAddresses.map(mapCleaningAddress),
      },
    });
  } catch (error) {
    rethrow(error);
  }
});

customersRouter.delete("/customers/:id", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  await deleteCustomer(req.params.id).catch(
    withMessages({ ADDRESS_HAS_PENDING_JOBS: "This customer has pending jobs" })
  );
  res.json({ message: "Customer deleted" });
});
