// Build-time configuration. Vite replaces `import.meta.env.VITE_*` when building.
//
// `VITE_SWITCH_TO_NEW_INFRA=true` switches the app from Amplify to our own
// infrastructure. Anything else (absent, empty, "false"...) keeps Amplify.

export type CognitoConfig = {
  userPoolId: string;
  clientId: string;
  region: string;
};

export type Config = {
  switchToNewInfra: boolean;
  // Only set when `switchToNewInfra` is true.
  cognito?: CognitoConfig;
};

type Env = Record<string, string | undefined>;

export const readConfig = (env: Env): Config => {
  if (env.VITE_SWITCH_TO_NEW_INFRA !== "true") {
    return { switchToNewInfra: false };
  }
  const userPoolId = env.VITE_COGNITO_USER_POOL_ID;
  const clientId = env.VITE_COGNITO_CLIENT_ID;
  const missing = [
    "VITE_COGNITO_USER_POOL_ID",
    "VITE_COGNITO_CLIENT_ID",
    "VITE_API_URL",
    "VITE_ADMIN_QUERIES_URL",
  ].filter((name) => !env[name]);
  if (!userPoolId || !clientId || missing.length) {
    const names =
      missing.length > 1
        ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`
        : missing[0];
    throw new Error(
      `VITE_SWITCH_TO_NEW_INFRA is true, but ${names} ${
        missing.length > 1 ? "are" : "is"
      } not set.`
    );
  }
  // Pool IDs look like `eu-west-2_AbC123`: the region is the part before `_`.
  const region = userPoolId.split("_")[0];
  if (!region || region === userPoolId) {
    throw new Error(
      `VITE_COGNITO_USER_POOL_ID "${userPoolId}" is not valid (expected <region>_<id>).`
    );
  }
  return {
    switchToNewInfra: true,
    cognito: { userPoolId, clientId, region },
  };
};

export const config = readConfig(import.meta.env);
