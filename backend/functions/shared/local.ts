import { CognitoJwtVerifier } from "aws-jwt-verify";
import express, { type Express, type Request } from "express";
import type { Claims, ClaimsSource } from "./caller";

type Verifier = { verify: (token: string) => Promise<unknown> };

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

const verifiedClaims = new WeakMap<Request, Claims>();

export const localClaims: ClaimsSource = (req) => verifiedClaims.get(req);

// Does locally what API Gateway does in the cloud: CORS and the JWT authorizer.
export const createLocalGateway = (
  app: Express,
  verifier: Verifier,
  corsOrigin: string
) => {
  const gateway = express();
  gateway.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", corsOrigin);
    res.header("Access-Control-Allow-Headers", "authorization,content-type");
    res.header("Access-Control-Allow-Methods", "*");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  gateway.use(async (req, res, next) => {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    try {
      if (!token) throw new Error("no token");
      verifiedClaims.set(req, (await verifier.verify(token)) as Claims);
    } catch {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    next();
  });
  gateway.use(app);
  return gateway;
};

export const startLocal = (app: Express, defaultPort: number) => {
  const verifier = CognitoJwtVerifier.create({
    userPoolId: requireEnv("USER_POOL_ID"),
    clientId: requireEnv("USER_POOL_CLIENT_ID"),
    tokenUse: "access",
  });
  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";
  const port = Number(process.env.PORT ?? defaultPort);

  createLocalGateway(app, verifier, corsOrigin).listen(port, () => {
    console.log(`Listening on http://localhost:${port} (CORS: ${corsOrigin})`);
  });
};
