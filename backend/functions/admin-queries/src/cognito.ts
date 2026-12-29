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
  type AttributeType,
  type UserType,
} from "@aws-sdk/client-cognito-identity-provider";

const client = new CognitoIdentityProviderClient();

const userPoolId = () => process.env.USER_POOL_ID;

export type NewUser = {
  email: string;
  password: string;
  name?: string;
  color?: string;
  commissionPercentage?: number;
};

export type UserChanges = {
  email?: string;
  password?: string;
  name?: string;
  color?: string;
  commissionPercentage?: number;
};

export const addUserToGroup = async (username: string, groupname: string) => {
  await client.send(
    new AdminAddUserToGroupCommand({
      UserPoolId: userPoolId(),
      Username: username,
      GroupName: groupname,
    })
  );
  return { message: `Success adding ${username} to ${groupname}` };
};

export const removeUserFromGroup = async (
  username: string,
  groupname: string
) => {
  await client.send(
    new AdminRemoveUserFromGroupCommand({
      UserPoolId: userPoolId(),
      Username: username,
      GroupName: groupname,
    })
  );
  return { message: `Removed ${username} from ${groupname}` };
};

export const createUser = async (
  { email, password, name, color, commissionPercentage }: NewUser,
  redirectTo: string | undefined
) => {
  const attributes: AttributeType[] = [
    { Name: "email", Value: email },
    { Name: "email_verified", Value: "True" },
  ];
  if (color) attributes.push({ Name: "custom:color", Value: color });
  if (name) attributes.push({ Name: "name", Value: name });
  if (commissionPercentage !== undefined) {
    attributes.push({
      Name: "custom:commission_perc",
      Value: String(commissionPercentage),
    });
  }

  await client.send(
    new AdminCreateUserCommand({
      UserPoolId: userPoolId(),
      Username: email,
      TemporaryPassword: password,
      UserAttributes: attributes,
      DesiredDeliveryMediums: ["EMAIL"],
      // Read by the CustomMessage trigger to build the invitation link.
      ClientMetadata: redirectTo ? { redirectTo } : undefined,
    })
  );
  return { message: `Create user ${email}` };
};

// The email itself is never changed: sending one only marks it verified.
export const updateUser = async (
  username: string,
  { email, color, name, password, commissionPercentage }: UserChanges
) => {
  const attributes: AttributeType[] = [];
  if (email) attributes.push({ Name: "email_verified", Value: "true" });
  if (color) attributes.push({ Name: "custom:color", Value: color });
  if (name) attributes.push({ Name: "name", Value: name });
  if (commissionPercentage !== undefined) {
    attributes.push({
      Name: "custom:commission_perc",
      Value: String(commissionPercentage),
    });
  }

  if (attributes.length) {
    await client.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: userPoolId(),
        Username: username,
        UserAttributes: attributes,
      })
    );
  }
  if (password) {
    await client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: userPoolId(),
        Username: username,
        Password: password,
        Permanent: true,
      })
    );
  }
};

export const removeUser = async (username: string) => {
  await client.send(
    new AdminDeleteUserCommand({ UserPoolId: userPoolId(), Username: username })
  );
  return { message: `Removed ${username}` };
};

export const listGroupsForUser = async (
  username: string,
  limit?: number,
  nextToken?: string
) => {
  const { Groups, NextToken } = await client.send(
    new AdminListGroupsForUserCommand({
      UserPoolId: userPoolId(),
      Username: username,
      Limit: limit,
      NextToken: nextToken,
    })
  );
  return {
    Groups: (Groups ?? []).map(({ GroupName, Description }) => ({
      GroupName,
      Description,
    })),
    NextToken,
  };
};

export const listUsersWithGroups = async (
  limit?: number,
  paginationToken?: string
) => {
  const { Users, PaginationToken } = await client.send(
    new ListUsersCommand({
      UserPoolId: userPoolId(),
      Limit: limit,
      PaginationToken: paginationToken,
    })
  );
  const users = await Promise.all(
    (Users ?? []).map(async (user: UserType) => {
      const { Groups } = await listGroupsForUser(user.Username!, 25);
      return { ...user, Groups: Groups.map((g) => g.GroupName!) };
    })
  );
  return { Users: users, NextToken: PaginationToken };
};
