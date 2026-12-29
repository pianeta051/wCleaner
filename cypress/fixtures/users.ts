import type { JobAssignation } from "../../src/types/types";

export const FIRST_USER_ID = "user-001";

export const SECOND_USER_ID = "user-002";

export const FIRST_USER = {
  id: FIRST_USER_ID,
  name: "John Smith",
  email: "john@example.com",
  color: "#1976d2",
  groups: ["Admin"],
};

export const SECOND_USER = {
  id: SECOND_USER_ID,
  name: "Jane Smith",
  email: "jane@example.com",
  color: "#388e3c",
  groups: [],
};

type TestUser = {
  id: string;
  name: string;
  email: string;
  color: string;
  groups: string[];
};

const toCognitoUser = (user: TestUser) => ({
  Username: user.id,
  Attributes: [
    {
      Name: "email",
      Value: user.email,
    },
    {
      Name: "name",
      Value: user.name,
    },
    {
      Name: "custom:color",
      Value: user.color,
    },
  ],
  Groups: [...user.groups],
});

export const createJobAssignation = (
  user: TestUser = FIRST_USER
): JobAssignation => ({
  sub: user.id,
  name: user.name,
  email: user.email,
  color: user.color,
});

export const USERS = [toCognitoUser(FIRST_USER), toCognitoUser(SECOND_USER)];
