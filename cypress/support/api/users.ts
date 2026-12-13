import { USERS } from "../../fixtures/users";

import { mockApi } from "./intercept";

import { MockOptions, isSuccessfulResponse } from "./types";

export type MockUsersOptions = MockOptions & {
  users?: typeof USERS;
};

export const mockUsers = ({
  users = USERS,
  statusCode = 200,
  delay = 0,
  alias = "getUsers",
  error = "Unable to load users",
}: MockUsersOptions = {}) =>
  mockApi({
    method: "GET",
    pathname: "/listUsers",
    statusCode,
    delay,
    alias,
    body: isSuccessfulResponse(statusCode) ? { Users: users } : { error },
  });
