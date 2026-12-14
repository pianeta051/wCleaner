import { Router } from "express";
import { getOutcodes } from "../db/customers";
import { requireAdmin } from "../http";

export const outcodesRouter = Router();

outcodesRouter.get("/outcodes", async function (req, res) {
  requireAdmin(req, "User unauthorized");
  const { outcodes } = await getOutcodes();
  res.json({ outcodes });
});
