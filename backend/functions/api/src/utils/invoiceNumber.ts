import { BadRequestError } from "../errors";

export const INVOICE_PREFIX = "CWC";
export const INVOICE_DIGITS = 5;

export const formatInvoiceNumber = (value: unknown): string | undefined => {
  const num = Number(value);

  if (!Number.isFinite(num)) {
    return undefined;
  }

  return `${INVOICE_PREFIX}${String(num).padStart(INVOICE_DIGITS, "0")}`;
};

export const padInvoice = (value: unknown): string => {
  const num = Number(value);

  if (!Number.isFinite(num) || num < 0) {
    throw new BadRequestError("INVALID_INVOICE_NUMBER");
  }

  return String(num).padStart(INVOICE_DIGITS, "0");
};

// Accepts a raw number or a formatted string ("CWC00015" -> 15).
export const parseInvoiceNumber = (input: unknown): number => {
  if (input === undefined || input === null) {
    throw new BadRequestError("INVALID_INVOICE_NUMBER");
  }

  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) {
      throw new BadRequestError("INVALID_INVOICE_NUMBER");
    }
    return input;
  }

  if (typeof input !== "string") {
    throw new BadRequestError("INVALID_INVOICE_NUMBER");
  }

  const trimmed = input.trim().toUpperCase();

  if (trimmed.startsWith(INVOICE_PREFIX)) {
    const numericPart = trimmed.replace(INVOICE_PREFIX, "");
    const parsed = Number(numericPart);

    if (!Number.isFinite(parsed)) {
      throw new BadRequestError("INVALID_INVOICE_NUMBER");
    }

    return parsed;
  }
  const parsed = Number(trimmed);

  if (!Number.isFinite(parsed)) {
    throw new BadRequestError("INVALID_INVOICE_NUMBER");
  }

  return parsed;
};
