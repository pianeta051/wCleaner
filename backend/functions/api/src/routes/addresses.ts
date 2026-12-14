import dayjs from "dayjs";
import { Router } from "express";
import {
  addCustomerAddress,
  deleteAddress,
  getCleaningAddresses,
  getDueCleaningAddresses,
} from "../db/addresses";
import { getCustomersByIds } from "../db/customers";
import { withMessages } from "../errors";
import { requireAdmin } from "../http";
import { mapCleaningAddress } from "../mappers";

export const addressesRouter = Router();

addressesRouter.post(
  "/customers/:customerId/address",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const customerId = req.params.customerId;
    const { name, address, postcode } = req.body;

    if (!name) {
      res.status(400).json({ error: "Name cannot be empty" });
      return;
    }

    if (!address) {
      res.status(400).json({ error: "Address cannot be empty" });
      return;
    }

    if (!postcode) {
      res.status(400).json({ error: "postcode cannot be empty" });
      return;
    }

    const createdCustomerAddress = await addCustomerAddress(customerId, {
      name,
      address,
      postcode,
    });

    res.json({
      customerAddress: {
        ...createdCustomerAddress,
        customerId,
      },
    });
  }
);

addressesRouter.delete(
  "/customers/:customerId/address/:addressId",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const customerId = req.params.customerId;
    const addressId = req.params.addressId;
    await deleteAddress(customerId, addressId).catch(
      withMessages({
        DELETING_LAST_ADDRESS: "The last address cannot be deleted",
        ADDRESS_HAS_PENDING_JOBS: "This address has pending jobs",
      })
    );
    res.json({ message: "Address deleted" });
  }
);

addressesRouter.get(
  "/customers/:customerId/addresses",
  async function (req, res) {
    requireAdmin(req, "User unauthorized");
    const id = req.params.customerId;
    const items = await getCleaningAddresses(id);

    const addresses = items.map(mapCleaningAddress);

    res.json({ addresses });
  }
);

addressesRouter.get("/addresses/due", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const days = Number(req.query.days) || 7;

  const end = dayjs().endOf("day").add(days, "day").valueOf();

  const items = await getDueCleaningAddresses(undefined, end);

  const addresses = items.map(mapCleaningAddress);

  const customerIds = addresses.map((address) => address.customerId);

  const customers = await getCustomersByIds(customerIds);

  const customersById = new Map(
    customers.map((customer) => [
      customer.PK.S!.replace("customer_", ""),
      customer,
    ])
  );

  const enrichedAddresses = addresses.map((address) => {
    const customer = customersById.get(address.customerId);

    return {
      ...address,
      customerName: customer?.name?.S,
      customerSlug: customer?.slug?.S,
    };
  });

  res.json({
    addresses: enrichedAddresses,
  });
});
