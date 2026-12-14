import { localClaims, startLocal } from "../../shared/local";
import { createApp } from "./app";

startLocal(createApp(localClaims), 4000);
