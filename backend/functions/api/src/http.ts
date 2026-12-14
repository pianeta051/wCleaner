import type { Request } from "express";
import { ForbiddenError, UnauthorizedError } from "./errors";

export const str = (value: unknown) =>
  typeof value === "string" ? value : undefined;

export const requireCaller = (req: Request) => {
  const userSub = req.authData?.userSub;
  if (!userSub) throw new UnauthorizedError();
  return { userSub, isAdmin: !!req.authData?.groups?.includes("Admin") };
};

export const requireAdmin = (req: Request, message: string) => {
  const caller = requireCaller(req);
  if (!caller.isAdmin) throw new ForbiddenError(message);
  return caller;
};
