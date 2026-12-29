import { Router } from "express";
import { getBillingSummary } from "../db/billing";
import { requireAdmin, str } from "../http";
import { mapJobTemporalFilters } from "../mappers";

export const billingRouter = Router();

billingRouter.get("/billing/summary", async function (req, res) {
  const startParameter = str(req.query.start);
  const endParameter = str(req.query.end);

  if (startParameter === undefined || endParameter === undefined) {
    res.status(400).json({
      error: "Start and end are required",
    });
    return;
  }

  const { start, end } = mapJobTemporalFilters(startParameter, endParameter);

  if (
    start === undefined ||
    end === undefined ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end < start
  ) {
    res.status(400).json({
      error: "Invalid date range",
    });
    return;
  }

  requireAdmin(req, "Admin access required");

  res.json(await getBillingSummary({ start, end }));
});
