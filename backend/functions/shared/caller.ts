import type { Request, RequestHandler } from "express";

export type Claims = Record<string, unknown>;

export type Caller = {
  sub: string;
  groups: string[];
};

declare global {
  namespace Express {
    interface Request {
      caller?: Caller;
    }
  }
}

export type ClaimsSource = (
  req: Request
) => Claims | undefined | Promise<Claims | undefined>;

// HTTP APIs flatten array claims into a string like "[Admin Other]".
export const parseGroups = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== "string") return [];
  return value
    .replace(/^\[|\]$/g, "")
    .split(/[\s,]+/)
    .filter(Boolean);
};

export const callerFromClaims = (claims: Claims | undefined) => {
  if (!claims || typeof claims.sub !== "string") return undefined;
  return { sub: claims.sub, groups: parseGroups(claims["cognito:groups"]) };
};

export const attachCaller =
  (source: ClaimsSource): RequestHandler =>
  async (req, _res, next) => {
    try {
      req.caller = callerFromClaims(await source(req));
      next();
    } catch (err) {
      next(err);
    }
  };
