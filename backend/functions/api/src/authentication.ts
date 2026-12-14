import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import type { Request } from "express";

export type UserInfo = Record<string, string>;

export type AuthData = {
  userSub?: string;
  groups?: string[];
};

declare global {
  namespace Express {
    interface Request {
      authData?: AuthData;
    }
  }
}

const cognitoClient = new CognitoIdentityProviderClient();

export const getAuthData = (req: Request): AuthData =>
  req.caller ? { userSub: req.caller.sub, groups: req.caller.groups } : {};

const callerInfo = new WeakMap<Request, Promise<UserInfo | undefined>>();

// The caller's Cognito attributes, fetched at most once per request and only by routes that need them.
export const getCallerInfo = (req: Request): Promise<UserInfo | undefined> => {
  let info = callerInfo.get(req);
  if (!info) {
    info = req.caller
      ? getUserInfo(req.caller.sub)
      : Promise.resolve(undefined);
    callerInfo.set(req, info);
  }
  return info;
};

const USER_ATTRIBUTES = ["sub", "name", "email", "custom:color"];

export const getUserInfo = async (userSub: string) => {
  const command = new AdminGetUserCommand({
    UserPoolId: process.env.USER_POOL_ID,
    Username: userSub,
  });
  const response = await cognitoClient.send(command);
  return response.UserAttributes!.reduce<UserInfo>((acc, { Name, Value }) => {
    if (Name && USER_ATTRIBUTES.includes(Name)) {
      const attrName = Name.startsWith("custom:") ? Name.split(":")[1] : Name;
      acc[attrName] = Value!;
    }
    return acc;
  }, {});
};

const DELETED_USER = { name: "Deleted user", email: "", color: "#a8a8a8ff" };

const getUserInfoOrPlaceholder = async (sub: string): Promise<UserInfo> => {
  try {
    return await getUserInfo(sub);
  } catch (error) {
    if (error instanceof Error && error.name === "UserNotFoundException") {
      return { sub, ...DELETED_USER };
    }
    throw error;
  }
};

export const getJobUsers = async (jobs: Record<string, AttributeValue>[]) => {
  const userIds = [
    ...new Set(
      jobs
        .map((job) => job.assigned_to?.S)
        .filter((sub): sub is string => !!sub)
    ),
  ];
  const users = await Promise.all(userIds.map(getUserInfoOrPlaceholder));

  const usersAssignation: Record<string, UserInfo> = {};
  for (const job of jobs) {
    const sub = job.assigned_to?.S;
    const assignedTo = sub ? users.find((u) => u.sub === sub) : null;
    const jobId = job.SK?.S?.replace("job_", "");
    if (assignedTo) {
      usersAssignation[String(jobId)] = assignedTo;
    }
  }
  return usersAssignation;
};
