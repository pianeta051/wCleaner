import type { Item } from "./types";

// Base64 of the DynamoDB LastEvaluatedKey, exactly as DynamoDB returned it.
export const generateToken = (
  lastEvaluatedKey: Item | null | undefined
): string => {
  if (!lastEvaluatedKey) return "";

  return Buffer.from(JSON.stringify(lastEvaluatedKey), "utf8").toString(
    "base64"
  );
};

// Returns undefined (no ExclusiveStartKey) for anything that isn't a non-empty encoded object.
export const parseToken = (token: unknown): Item | undefined => {
  if (!token || typeof token !== "string" || !token.trim()) return undefined;

  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const parsed: unknown = JSON.parse(decoded);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return undefined;
    }
    if (Object.keys(parsed).length === 0) return undefined;

    return parsed as Item;
  } catch {
    return undefined;
  }
};
