const {
  CognitoIdentityProviderClient,
  AdminListGroupsForUserCommand,
  AdminGetUserCommand,
} = require("@aws-sdk/client-cognito-identity-provider");

const userPoolId = process.env.USER_POOL_ID;
const cognitoClient = new CognitoIdentityProviderClient();

console.log("USER POOL ID : " + userPoolId);

const getGroups = async (userSub) => {
  const params = {
    UserPoolId: userPoolId,
    Username: userSub,
  };
  const groups = [];
  do {
    const result = await cognitoClient.send(
      new AdminListGroupsForUserCommand(params)
    );
    groups.push(...(result.Groups ?? []).map((group) => group.GroupName));
    params.NextToken = result.NextToken;
  } while (params.NextToken);
  return groups;
};

const getAuthData = async (req) => {
  let userSub;
  if (process.env.MOCKED_USER_SUB) {
    userSub = process.env.MOCKED_USER_SUB;
  } else {
    const authProvider =
      req.apiGateway?.event.requestContext.identity
        .cognitoAuthenticationProvider;
    if (!authProvider) {
      return {};
    }
    const providerParts = authProvider.split(":");
    userSub = providerParts[providerParts.length - 1];
  }

  const groups = await getGroups(userSub);
  const userInfo = await getUserInfo(userSub);
  return {
    userSub,
    groups,
    userInfo,
  };
};

const USER_ATTRIBUTES = ["sub", "name", "email", "custom:color"];
const getCognitoUser = (userSub) => {
  const params = {
    UserPoolId: userPoolId,
    Username: userSub,
  };
  const command = new AdminGetUserCommand(params);
  return cognitoClient.send(command);
};

// Keep financial attributes out of the user details returned by job endpoints.
const getCommissionPercentage = async (userSub) => {
  const { UserAttributes } = await getCognitoUser(userSub);
  const raw = UserAttributes?.find(
    (attribute) => attribute.Name === "custom:commission_perc"
  )?.Value;
  if (raw === undefined) return "0";

  const percentage = Number(raw);
  if (
    !raw.trim() ||
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100
  ) {
    throw new Error("Invalid commission percentage");
  }
  if (percentage === 0 || (await getGroups(userSub)).includes("Admin"))
    return "0";
  return raw;
};

const getUserInfo = async (userSub) => {
  const response = await getCognitoUser(userSub);
  return response.UserAttributes.reduce((acc, { Name, Value }) => {
    if (USER_ATTRIBUTES.includes(Name)) {
      const attrName = Name.startsWith("custom:") ? Name.split(":")[1] : Name;
      acc[attrName] = Value;
    }
    return acc;
  }, {});
};

const getJobUsers = async (jobs) => {
  const userIds = [];
  jobs.forEach((item) => {
    let userId;
    if (item.assigned_to?.S) {
      userId = item.assigned_to?.S;
      if (!userIds.includes(userId)) {
        userIds.push(userId);
      }
    }
  });

  const users = [];
  for (const item of userIds) {
    try {
      const user = await getUserInfo(item);
      users.push(user);
    } catch (error) {
      if (error.name === "UserNotFoundException") {
        users.push({
          sub: item,
          name: "Deleted user",
          email: "",
          color: "#a8a8a8ff",
        });
      } else {
        throw error;
      }
    }
  }

  const usersAssignation = {};
  for (const job of jobs) {
    const sub = job.assigned_to?.S;
    const assignedTo = sub ? users.find((u) => u.sub === sub) : null;
    const jobId = job.SK?.S?.replace("job_", "");
    if (assignedTo) {
      usersAssignation[jobId] = assignedTo;
    }
  }
  return usersAssignation;
};

module.exports = {
  getAuthData,
  getCommissionPercentage,
  getUserInfo,
  getJobUsers,
};
