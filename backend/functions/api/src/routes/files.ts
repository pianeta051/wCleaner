import { Router } from "express";
import { editCustomer } from "../db/customers";
import { withMessages } from "../errors";
import { requireAdmin } from "../http";

export const filesRouter = Router();

filesRouter.put("/customers/:customerId/files", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const customerId = req.params.customerId;
  const { fileUrls } = req.body;

  if (!Array.isArray(fileUrls)) {
    res.status(400).json({ error: "FileUrls must be an array of strings" });
    return;
  }

  if (!fileUrls.every((url: unknown) => typeof url === "string")) {
    res.status(400).json({ error: "FileUrls must contain only strings" });
    return;
  }

  const updatedCustomer = await editCustomer(customerId, {
    fileUrls,
  }).catch(withMessages({ NOT_EXISTING_CUSTOMER: "Not existing customer" }));

  res.json({ customer: updatedCustomer });
});
