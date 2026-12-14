import serverlessExpress, {
  getCurrentInvoke,
} from "@codegenie/serverless-express";
import type { APIGatewayProxyEventV2, Context } from "aws-lambda";
import type { Express } from "express";
import type { ClaimsSource } from "./caller";

export const lambdaClaims: ClaimsSource = () =>
  getCurrentInvoke().event?.requestContext?.authorizer?.jwt?.claims;

export const createHandler = (app: Express) => {
  const handler = serverlessExpress({ app });
  // Preflights reach the Lambda through an unauthenticated route; API Gateway adds the CORS headers.
  return async (event: APIGatewayProxyEventV2, context: Context) =>
    event.requestContext?.http?.method === "OPTIONS"
      ? { statusCode: 204 }
      : handler(event, context, () => {});
};
