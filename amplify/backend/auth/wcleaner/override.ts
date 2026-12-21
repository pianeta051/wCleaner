import {
  AmplifyAuthCognitoStackTemplate,
  AmplifyProjectInfo,
} from "@aws-amplify/cli-extensibility-helper";

export function override(
  resources: AmplifyAuthCognitoStackTemplate,
  _amplifyProjectInfo: AmplifyProjectInfo
) {
  const customAttribute = {
    attributeDataType: "String",
    developerOnlyAttribute: false,
    mutable: true,
    name: "color",
    required: false,
  };

  const email = {
    mutable: true,
    name: "email",
    required: true,
  };

  const commissionPercentage = {
    attributeDataType: "Number",
    developerOnlyAttribute: false,
    mutable: true,
    name: "commission_percentage",
    required: false,
    numberAttributeConstraints: {
      minValue: "0",
      maxValue: "100",
    },
  };

  const writeAttributes = [
    "oidc:profile",
    "email",
    "phone_number",
    "address",
    "custom:color",
  ];

  const readAttributes = [
    ...writeAttributes,
    "email_verified",
    "phone_number_verified",
    "custom:commission_percentage",
  ];

  resources.userPool.schema = [customAttribute, email, commissionPercentage];

  if (!resources.userPoolClient || !resources.userPoolClientWeb) {
    throw new Error("Missing Cognito user pool clients");
  }

  resources.userPoolClient.readAttributes = readAttributes;
  resources.userPoolClient.writeAttributes = writeAttributes;

  resources.userPoolClientWeb.readAttributes = readAttributes;
  resources.userPoolClientWeb.writeAttributes = writeAttributes;
}
