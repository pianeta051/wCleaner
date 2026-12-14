import { beforeEach, describe, expect, it } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  CognitoIdentityProviderClient,
  ListUsersCommand,
  UsernameExistsException,
} from "@aws-sdk/client-cognito-identity-provider";
import request from "supertest";
import type { Claims } from "../../shared/caller";
import { createApp } from "./app";

process.env.USER_POOL_ID = "eu-west-2_pool";

const cognito = mockClient(CognitoIdentityProviderClient);

let claims: Claims | undefined;
const app = createApp(() => claims);

const asAdmin = () => {
  claims = { sub: "admin-sub", "cognito:groups": "[Admin]" };
};

const groupsOf: Record<string, string[]> = {};
const mockUsers = (users: Record<string, string[]>) => {
  Object.assign(groupsOf, users);
  cognito.on(ListUsersCommand).resolves({
    Users: Object.keys(users).map((Username) => ({ Username })),
  });
};

beforeEach(() => {
  cognito.reset();
  for (const key of Object.keys(groupsOf)) delete groupsOf[key];
  cognito.on(AdminListGroupsForUserCommand).callsFake(({ Username }) => ({
    Groups: (groupsOf[Username] ?? []).map((GroupName) => ({
      GroupName,
      UserPoolId: "eu-west-2_pool",
      RoleArn: "arn:aws:iam::1:role/x",
      Precedence: 1,
    })),
  }));
  asAdmin();
});

describe("admin check", () => {
  it("refuses callers outside the Admin group and calls nothing", async () => {
    claims = { sub: "user-sub", "cognito:groups": "[Other]" };
    const res = await request(app)
      .post("/removeUser")
      .send({ username: "someone" });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe(
      "User does not have permissions to perform administrative tasks"
    );
    expect(cognito.calls()).toHaveLength(0);
  });

  it("refuses callers without groups", async () => {
    claims = { sub: "user-sub" };
    const res = await request(app).get("/listUsers");
    expect(res.status).toBe(403);
  });

  it("refuses requests without a caller", async () => {
    claims = undefined;
    const res = await request(app).get("/listUsers");
    expect(res.status).toBe(403);
  });
});

describe("POST /addUserToGroup", () => {
  it("adds the user to the group", async () => {
    const res = await request(app)
      .post("/addUserToGroup")
      .send({ username: "u1", groupname: "Admin" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Success adding u1 to Admin" });
    expect(
      cognito.commandCalls(AdminAddUserToGroupCommand)[0].args[0].input
    ).toEqual({
      UserPoolId: "eu-west-2_pool",
      Username: "u1",
      GroupName: "Admin",
    });
  });

  it("needs username and groupname", async () => {
    const res = await request(app).post("/addUserToGroup").send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("username and groupname are required");
  });
});

describe("POST /removeUserFromGroup", () => {
  it("refuses removing the last admin", async () => {
    mockUsers({ u1: ["Admin"], u2: [] });
    const res = await request(app)
      .post("/removeUserFromGroup")
      .send({ username: "u1", groupname: "Admin" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("User is the last admin");
    expect(cognito.commandCalls(AdminRemoveUserFromGroupCommand)).toHaveLength(
      0
    );
  });

  it("removes an admin when there are others", async () => {
    mockUsers({ u1: ["Admin"], u2: ["Admin"] });
    const res = await request(app)
      .post("/removeUserFromGroup")
      .send({ username: "u1", groupname: "Admin" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Removed u1 from Admin" });
  });
});

describe("POST /createUser", () => {
  it("creates a verified user with the optional attributes", async () => {
    const res = await request(app).post("/createUser").send({
      email: "a@b.com",
      password: "Secret1!",
      name: "Ann",
      color: "#fff",
      redirectTo: "http://localhost:3000",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Create user a@b.com" });
    expect(
      cognito.commandCalls(AdminCreateUserCommand)[0].args[0].input
    ).toEqual({
      UserPoolId: "eu-west-2_pool",
      Username: "a@b.com",
      TemporaryPassword: "Secret1!",
      UserAttributes: [
        { Name: "email", Value: "a@b.com" },
        { Name: "email_verified", Value: "True" },
        { Name: "custom:color", Value: "#fff" },
        { Name: "name", Value: "Ann" },
      ],
      DesiredDeliveryMediums: ["EMAIL"],
      ClientMetadata: { redirectTo: "http://localhost:3000" },
    });
  });

  it("returns Cognito's message, which the front-end matches on", async () => {
    cognito.on(AdminCreateUserCommand).rejects(
      new UsernameExistsException({
        message: "An account with the given email already exists.",
        $metadata: {},
      })
    );
    const res = await request(app)
      .post("/createUser")
      .send({ email: "a@b.com", password: "Secret1!" });
    expect(res.status).toBe(500);
    expect(res.body.message).toBe(
      "An account with the given email already exists."
    );
  });

  it("needs email and password", async () => {
    const res = await request(app)
      .post("/createUser")
      .send({ email: "a@b.com" });
    expect(res.status).toBe(400);
  });
});

describe("POST /removeUser", () => {
  it("deletes the user", async () => {
    const res = await request(app).post("/removeUser").send({ username: "u1" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Removed u1" });
    expect(cognito.commandCalls(AdminDeleteUserCommand)).toHaveLength(1);
  });
});

describe("GET /listUsers", () => {
  it("lists the users with their groups", async () => {
    mockUsers({ u1: ["Admin"], u2: [] });
    const res = await request(app).get("/listUsers");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      Users: [
        { Username: "u1", Groups: ["Admin"] },
        { Username: "u2", Groups: [] },
      ],
    });
  });

  it("passes limit and token as Limit and PaginationToken", async () => {
    mockUsers({});
    await request(app).get("/listUsers?limit=10&token=abc");
    expect(cognito.commandCalls(ListUsersCommand)[0].args[0].input).toEqual({
      UserPoolId: "eu-west-2_pool",
      Limit: 10,
      PaginationToken: "abc",
    });
  });
});

describe("GET /listGroupsForUser", () => {
  it("lists the groups without their internal fields", async () => {
    groupsOf.u1 = ["Admin"];
    const res = await request(app).get("/listGroupsForUser?username=u1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ Groups: [{ GroupName: "Admin" }] });
  });

  it("needs a username", async () => {
    const res = await request(app).get("/listGroupsForUser");
    expect(res.status).toBe(400);
  });
});

describe("PUT /user/:userId", () => {
  it("updates the attributes and sets the password", async () => {
    const res = await request(app).put("/user/u1").send({
      email: "x@y.com",
      name: "Ann",
      color: "#000",
      password: "New1!pass",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "User updated" });
    expect(
      cognito.commandCalls(AdminUpdateUserAttributesCommand)[0].args[0].input
        .UserAttributes
    ).toEqual([
      { Name: "email_verified", Value: "true" },
      { Name: "custom:color", Value: "#000" },
      { Name: "name", Value: "Ann" },
    ]);
    expect(
      cognito.commandCalls(AdminSetUserPasswordCommand)[0].args[0].input
    ).toEqual({
      UserPoolId: "eu-west-2_pool",
      Username: "u1",
      Password: "New1!pass",
      Permanent: true,
    });
  });

  it("does nothing without changes", async () => {
    const res = await request(app).put("/user/u1").send({});
    expect(res.status).toBe(200);
    expect(cognito.calls()).toHaveLength(0);
  });
});
