import { createHandler, lambdaClaims } from "../../shared/lambda";
import { createApp } from "./app";

export const handler = createHandler(createApp(lambdaClaims));
