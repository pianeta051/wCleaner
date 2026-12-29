/* eslint-disable */
/*
 * Copyright 2019-2019 Amazon.com, Inc. or its affiliates. All Rights Reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License"). You may not use this file except in compliance with
 * the License. A copy of the License is located at
 *
 *     http://aws.amazon.com/apache2.0/
 *
 * or in the "license" file accompanying this file. This file is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
 * CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions
 * and limitations under the License.
 */

const bodyParser = require("body-parser");
const express = require("express");
const awsServerlessExpressMiddleware = require("aws-serverless-express/middleware");

const {
  addUserToGroup,
  removeUserFromGroup,
  confirmUserSignUp,
  disableUser,
  enableUser,
  getUser,
  listUsers,
  listGroups,
  listGroupsForUser,
  listUsersInGroup,
  createUser,
  signUserOut,
  updateUser,
  removeUser,
  listUsersWithGroups,
} = require("./cognitoActions");

const MANDATORY_ENV_VARS = ["USERPOOL"];

const checkEnvVars = () => {
  const missingEnvVars = [];
  for (const envVar of MANDATORY_ENV_VARS) {
    if (process.env[envVar] === undefined) {
      missingEnvVars.push(envVar);
    }
  }
  if (missingEnvVars.length > 0) {
    throw new Error(`Missing required env vars: ${missingEnvVars.join(", ")}`);
  }
};

checkEnvVars();

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(awsServerlessExpressMiddleware.eventContext());

// Enable CORS for all methods
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept"
  );

  next();
});

// Only perform tasks if the user is in a specific group
const allowedGroup = process.env.GROUP;

const checkGroup = function (req, res, next) {
  if (req.path == "/signUserOut") {
    return next();
  }

  if (typeof allowedGroup === "undefined" || allowedGroup === "NONE") {
    return next();
  }

  // Fail if group enforcement is being used
  if (req.apiGateway.event.requestContext.authorizer.claims["cognito:groups"]) {
    const groups =
      req.apiGateway.event.requestContext.authorizer.claims[
        "cognito:groups"
      ].split(",");
    if (!(allowedGroup && groups.indexOf(allowedGroup) > -1)) {
      const err = new Error(
        `User does not have permissions to perform administrative tasks`
      );
      next(err);
    }
  } else {
    const err = new Error(
      `User does not have permissions to perform administrative tasks`
    );
    err.statusCode = 403;
    next(err);
  }
  next();
};

app.all("*", checkGroup);

const validateCommission = (req, res, next) => {
  const value = req.body?.commissionPercentage;
  if (value === undefined) return next();

  const percentage =
    typeof value === "number" || (typeof value === "string" && value.trim())
      ? Number(value)
      : NaN;

  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    return res
      .status(400)
      .json({ message: "Commission must be between 0 and 100" });
  }
  req.body.commissionPercentage = percentage;
  next();
};

app.post("/addUserToGroup", async (req, res, next) => {
  if (!req.body.username || !req.body.groupname) {
    const err = new Error("username and groupname are required");
    err.statusCode = 400;
    return next(err);
  }

  try {
    const response = await addUserToGroup(
      req.body.username,
      req.body.groupname
    );
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

app.post("/removeUserFromGroup", async (req, res, next) => {
  if (!req.body.username || !req.body.groupname) {
    const err = new Error("username and groupname are required");
    err.statusCode = 400;
    return next(err);
  }
  if (req.body.groupname === "Admin") {
    const response = await listUsersWithGroups();
    const admins = response.Users.filter((user) =>
      user.Groups.includes("Admin")
    );
    if (admins.length === 1 && admins[0].Username === req.body.username) {
      const err = new Error("User is the last admin");
      err.statusCode = 400;
      return next(err);
    }
  }

  try {
    const response = await removeUserFromGroup(
      req.body.username,
      req.body.groupname
    );
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

app.post("/createUser", validateCommission, async (req, res, next) => {
  if (!req.body.email || !req.body.password) {
    const err = new Error("email and password are required");
    err.statusCode = 400;
    return next(err);
  }

  const { redirectTo, ...user } = req.body;

  try {
    const response = await createUser(user, redirectTo);
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

app.post("/removeUser", async (req, res, next) => {
  if (!req.body.username) {
    const err = new Error("username are required");
    err.statusCode = 400;
    return next(err);
  }

  try {
    const response = await removeUser(req.body.username);
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

// app.post('/confirmUserSignUp', async (req, res, next) => {
//   if (!req.body.username) {
//     const err = new Error('username is required');
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     const response = await confirmUserSignUp(req.body.username);
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

// app.post('/disableUser', async (req, res, next) => {
//   if (!req.body.username) {
//     const err = new Error('username is required');
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     const response = await disableUser(req.body.username);
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

// app.post('/enableUser', async (req, res, next) => {
//   if (!req.body.username) {
//     const err = new Error('username is required');
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     const response = await enableUser(req.body.username);
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

// app.get("/getUser", async (req, res, next) => {
//   if (!req.query.username) {
//     const err = new Error("username is required");
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     const response = await getUser(req.query.username);
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

app.get("/listUsers", async (req, res, next) => {
  try {
    let response;
    if (req.query.token) {
      response = await listUsersWithGroups(
        req.query.limit || 25,
        req.query.token
      );
    } else if (req.query.limit) {
      response = await listUsersWithGroups((Limit = req.query.limit));
    } else {
      response = await listUsersWithGroups();
    }
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

// app.get("/listGroups", async (req, res, next) => {
//   try {
//     let response;
//     if (req.query.token) {
//       response = await listGroups(req.query.limit || 25, req.query.token);
//     } else if (req.query.limit) {
//       response = await listGroups((Limit = req.query.limit));
//     } else {
//       response = await listGroups();
//     }
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

app.get("/listGroupsForUser", async (req, res, next) => {
  if (!req.query.username) {
    const err = new Error("username is required");
    err.statusCode = 400;
    return next(err);
  }

  try {
    let response;
    if (req.query.token) {
      response = await listGroupsForUser(
        req.query.username,
        req.query.limit || 25,
        req.query.token
      );
    } else if (req.query.limit) {
      response = await listGroupsForUser(
        req.query.username,
        (Limit = req.query.limit)
      );
    } else {
      response = await listGroupsForUser(req.query.username);
    }
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
});

app.put("/user/:userId", validateCommission, async (req, res, next) => {
  try {
    const id = req.params.userId;
    await updateUser(id, req.body);
    res.status(200).json({ message: "User updated" });
  } catch (err) {
    next(err);
  }
});

// app.get("/listUsersInGroup", async (req, res, next) => {
//   if (!req.query.groupname) {
//     const err = new Error("groupname is required");
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     let response;
//     if (req.query.token) {
//       response = await listUsersInGroup(
//         req.query.groupname,
//         req.query.limit || 25,
//         req.query.token
//       );
//     } else if (req.query.limit) {
//       response = await listUsersInGroup(
//         req.query.groupname,
//         (Limit = req.query.limit)
//       );
//     } else {
//       response = await listUsersInGroup(req.query.groupname);
//     }
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

// app.post("/signUserOut", async (req, res, next) => {
//   /**
//    * To prevent rogue actions of users with escalated privilege signing
//    * other users out, we ensure it's the same user making the call
//    * Note that this only impacts actions the user can do in User Pools
//    * such as updating an attribute, not services consuming the JWT
//    */
//   if (
//     req.body.username !=
//       req.apiGateway.event.requestContext.authorizer.claims.username &&
//     req.body.username !=
//       /[^/]*$/.exec(req.apiGateway.event.requestContext.identity.userArn)[0]
//   ) {
//     const err = new Error("only the user can sign themselves out");
//     err.statusCode = 400;
//     return next(err);
//   }

//   try {
//     const response = await signUserOut(req.body.username);
//     res.status(200).json(response);
//   } catch (err) {
//     next(err);
//   }
// });

// Error middleware must be defined last
app.use((err, req, res, next) => {
  console.error(err.message);
  if (!err.statusCode) err.statusCode = 500; // If err has no specified error code, set error code to 'Internal Server Error (500)'
  res.status(err.statusCode).json({ message: err.message }).end();
});

const APP_PORT = process.env.APP_PORT ?? 3000;

app.listen(APP_PORT, () => {
  console.log("App started");
});

module.exports = app;
