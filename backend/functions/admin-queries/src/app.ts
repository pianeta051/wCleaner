import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from "express";
import { attachCaller, type ClaimsSource } from "../../shared/caller";
import {
  addUserToGroup,
  createUser,
  listGroupsForUser,
  listUsersWithGroups,
  removeUser,
  removeUserFromGroup,
  updateUser,
} from "./cognito";

const ADMIN_GROUP = "Admin";

class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.caller?.groups.includes(ADMIN_GROUP)) {
    throw new HttpError(
      403,
      "User does not have permissions to perform administrative tasks"
    );
  }
  next();
};

const validateCommission: RequestHandler = (req, res, next) => {
  const value = req.body?.commissionPercentage;
  if (value === undefined) return next();

  const percentage =
    typeof value === "number" || (typeof value === "string" && value.trim())
      ? Number(value)
      : NaN;

  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    throw new HttpError(400, "Commission must be between 0 and 100");
  }
  req.body.commissionPercentage = percentage;
  next();
};

const optionalNumber = (value: unknown) =>
  value === undefined || value === "" ? undefined : Number(value);

const optionalString = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

const isLastAdmin = async (username: string) => {
  const { Users } = await listUsersWithGroups();
  const admins = Users.filter((user) => user.Groups.includes(ADMIN_GROUP));
  return admins.length === 1 && admins[0].Username === username;
};

export const createApp = (claims: ClaimsSource) => {
  const app = express();
  app.use(express.json());
  app.use(attachCaller(claims));
  app.use(requireAdmin);

  app.post("/addUserToGroup", async (req, res) => {
    const { username, groupname } = req.body ?? {};
    if (!username || !groupname) {
      throw new HttpError(400, "username and groupname are required");
    }
    res.json(await addUserToGroup(username, groupname));
  });

  app.post("/removeUserFromGroup", async (req, res) => {
    const { username, groupname } = req.body ?? {};
    if (!username || !groupname) {
      throw new HttpError(400, "username and groupname are required");
    }
    if (groupname === ADMIN_GROUP && (await isLastAdmin(username))) {
      throw new HttpError(400, "User is the last admin");
    }
    res.json(await removeUserFromGroup(username, groupname));
  });

  app.post("/createUser", validateCommission, async (req, res) => {
    const { redirectTo, ...user } = req.body ?? {};
    if (!user.email || !user.password) {
      throw new HttpError(400, "email and password are required");
    }
    res.json(await createUser(user, redirectTo));
  });

  app.post("/removeUser", async (req, res) => {
    const { username } = req.body ?? {};
    if (!username) throw new HttpError(400, "username are required");
    res.json(await removeUser(username));
  });

  app.get("/listUsers", async (req, res) => {
    const token = optionalString(req.query.token);
    const limit = optionalNumber(req.query.limit) ?? (token ? 25 : undefined);
    res.json(await listUsersWithGroups(limit, token));
  });

  app.get("/listGroupsForUser", async (req, res) => {
    const username = optionalString(req.query.username);
    if (!username) throw new HttpError(400, "username is required");
    const token = optionalString(req.query.token);
    const limit = optionalNumber(req.query.limit) ?? (token ? 25 : undefined);
    res.json(await listGroupsForUser(username, limit, token));
  });

  app.put<{ userId: string }>(
    "/user/:userId",
    validateCommission,
    async (req, res) => {
      await updateUser(req.params.userId, req.body ?? {});
      res.json({ message: "User updated" });
    }
  );

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err.message);
    res.status(err.statusCode ?? 500).json({ message: err.message });
  };
  app.use(errorHandler);

  return app;
};
