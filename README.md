# wCleaner

Software to manage a cleaning business. Make a booking, calendar, list of clients etc.

The app is moving off AWS Amplify (see [meta/refactor-plan.md](meta/refactor-plan.md)). Until the cutover, **production still runs on the old Amplify app** (`amplify.yml`, `amplify/`): don't remove or change those yet.

- [Run the front-end locally](#run-the-front-end-locally)
- [Run the APIs locally](#run-the-apis-locally)
- [Bootstrap an AWS account](#bootstrap-an-aws-account)
- [Update the bootstrap stack](#update-the-bootstrap-stack)
- [Configure a GitHub repo](#configure-a-github-repo)
- [Add an environment](#add-an-environment)
- [Deploy an environment](#deploy-an-environment)
- [Deploy the front-end](#deploy-the-front-end)
- [Create the first admin user](#create-the-first-admin-user)
- [Add a parameter](#add-a-parameter)

## Run the front-end locally

The front-end still reads its backend config from `src/amplifyconfiguration.json`, which isn't committed. Once, install the [Amplify CLI](https://docs.amplify.aws/cli/start/install/), then copy the `amplify pull` command from the Amplify console (your app → Back end) and run it in the repo. Then:

```sh
yarn install
yarn start
```

### Against our own Cognito pool (no Amplify)

The app has a second mode that talks to a `wcleaner-<env>` user pool directly, with no Amplify library and no `amplifyconfiguration.json`. It's chosen at build time by `VITE_SWITCH_TO_NEW_INFRA`: anything other than exactly `true` (including not setting it) keeps the Amplify mode above, which is what Amplify Hosting builds.

**Requires:** the environment's infra deployed ([Deploy an environment](#deploy-an-environment)) and a user in its pool ([Create the first admin user](#create-the-first-admin-user)). Create `.env.local` (not committed):

```
VITE_SWITCH_TO_NEW_INFRA=true
VITE_COGNITO_USER_POOL_ID=<UserPoolId output of wcleaner-<env>>
VITE_COGNITO_CLIENT_ID=<UserPoolClientId output of wcleaner-<env>>
VITE_HOST=http://localhost:3000
VITE_API_URL=<ApiUrl output of wcleaner-<env>>
VITE_ADMIN_QUERIES_URL=<AdminQueriesUrl output of wcleaner-<env>>
```

The outputs are in the AWS console: **CloudFormation** → `wcleaner-<env>` → **Outputs**. Then `yarn start`.

If one of these variables is missing the app stops at startup and says which. Everything works except file storage, which isn't migrated yet. The APIs accept `http://localhost:3000` as a CORS origin in `dev` only. `VITE_HOST=http://localhost:3000` is an allowed link origin for `dev` only (the `ALLOWED_REDIRECT_ORIGINS` variable of the `dev` GitHub environment): the emails still link to the deployed front-end unless the request comes from localhost.

### Run the APIs locally

**Requires:** the environment's infra deployed, and an AWS profile that can read and write its table and manage its user pool (an admin profile works). Local runs use the real table and pool of that environment, so only point them at `dev`.

```sh
cp backend/functions/.env.local.example backend/functions/.env.local   # fill in the stack outputs
./run-api             # http://localhost:4000
./run-admin-queries   # http://localhost:4001
```

They reload on changes. Like the deployed APIs, they answer 401 without a valid access token of the pool's web client, and allow CORS from `CORS_ORIGIN`. To use them from the front-end, set `VITE_API_URL=http://localhost:4000/` and `VITE_ADMIN_QUERIES_URL=http://localhost:4001/` in the root `.env.local`, then sign in as usual.

## Bootstrap an AWS account

**When:** once per AWS account, before anything can be deployed to it. Needs an admin profile in that account (never root). It creates the artifacts bucket, the GitHub OIDC provider, the deployer role (used by GitHub Actions) and the execution role (used by CloudFormation).

**Requires:** AWS CLI v2, [`jq`](https://jqlang.org/), the repo checked out on `main`. Run everything from the repo root.

1. List the GitHub repos allowed to deploy to this account in `infra/bootstrap.env` (gitignored, so each admin keeps their own):

   ```sh
   cp infra/bootstrap.env.example infra/bootstrap.env
   ```

   Edit it and set `GITHUB_REPOS`, separated by spaces:

   ```sh
   GITHUB_REPOS="pianeta051/wCleaner"
   ```

   **Private repos:** the script can't look up their OIDC prefix, so write the prefix instead of `<owner>/<repo>`. It's `repo:<owner>/<repo>`, or `repo:<owner>@<owner id>/<repo>@<repo id>` if the repo uses immutable subject claims. Ask a repo admin if unsure.

2. Point the CLI at the account and the region the stacks will live in, and check it:

   ```sh
   export AWS_PROFILE=<profile>
   export AWS_DEFAULT_REGION=<region>
   aws sts get-caller-identity   # Account must be the target one, Arn must not end in :root
   ```

3. Deploy:

   ```sh
   infra/scripts/deploy-bootstrap.sh
   ```

   It prints the account, region and `GitHubSubjects` first: Ctrl-C if they're wrong. It reuses the account's GitHub OIDC provider if there's one already. It should end with `Successfully created/updated stack - wcleaner-bootstrap` and the stack outputs. You'll need `DeployerRoleArn` to [configure the GitHub repo](#configure-a-github-repo).

## Update the bootstrap stack

**When:** `infra/bootstrap.yaml` changed (e.g. the execution role needs a new permission), or a repo has to be added to or removed from the account. Admin only: CI can't change this stack. Do it **before** merging the change that needs the new permission: the merge triggers a deploy, which fails with `AccessDenied` until the bootstrap is updated.

1. Pull the latest `main`. To change the repos, edit `GITHUB_REPOS` in `infra/bootstrap.env` (it's the full list, not just the new ones).
2. Do [step 2 above](#bootstrap-an-aws-account) and run `infra/scripts/deploy-bootstrap.sh` again. If nothing changed it says `No changes to deploy`.

## Configure a GitHub repo

**When:** once per GitHub repo that deploys (`pianeta051/wCleaner`, or a fork deploying to its own account), after the AWS account is [bootstrapped](#bootstrap-an-aws-account) with that repo in `GitHubSubjects`. Needs admin access to the repo.

1. Check the repo is allowed to deploy (it must appear in the list):

   ```sh
   aws cloudformation describe-stacks --stack-name wcleaner-bootstrap \
     --query "Stacks[0].Parameters[?ParameterKey=='GitHubSubjects'].ParameterValue" --output text
   ```

   If it's missing, [update the bootstrap stack](#update-the-bootstrap-stack) first.

2. Get the deployer role ARN:

   ```sh
   aws cloudformation describe-stacks --stack-name wcleaner-bootstrap \
     --query "Stacks[0].Outputs[?OutputKey=='DeployerRoleArn'].OutputValue" --output text
   ```

3. Add the repository variables. On the repo's page on github.com:

   1. Click **Settings** (top bar, right of Insights; only visible to admins).
   2. In the left sidebar, open **Secrets and variables** → **Actions**.
   3. Pick the **Variables** tab (not Secrets), and click **New repository variable**.
   4. Enter the name and value, then **Add variable**. Repeat for each:

   | Name           | Value                                         |
   | -------------- | --------------------------------------------- |
   | `AWS_ROLE_ARN` | The ARN from step 2                           |
   | `AWS_REGION`   | The region the account was bootstrapped in    |
   | `DOMAIN_NAME`  | Optional, see [Custom domain](#custom-domain) |

4. Create the `dev` environment as in [Add an environment](#add-an-environment), with `DEPLOY_ON` = `main` and `ALLOWED_REDIRECT_ORIGINS` = `http://localhost:3000`.

5. Check it works. Open the **Actions** tab, pick **Deploy** in the left sidebar, then the **Run workflow** dropdown on the right → branch `main` → environment `dev` → **Run workflow**. Refresh and click the new run to follow it. It should go green, and the **Deploy infra** step should end with `Successfully created/updated stack - wcleaner-dev` (or `No changes to deploy`).

To deploy an environment to a different account, set `AWS_ROLE_ARN` (and `AWS_REGION`) as variables on that environment instead of on the repo: **Settings** → **Environments** → click the environment → **Environment variables** → **Add environment variable**.

## Add an environment

Each GitHub environment of the repo is one copy of the app: its own `wcleaner-<name>` stack, user pool, table, front-end URL, etc. `dev` is ours; each client gets one named after them (`dogs-united`, `evil-corp`, ...). Nothing in the repo lists them: the **Deploy** workflow asks GitHub for the environments on every run.

**When:** a new client, or a new account's `dev`. Needs admin access to the repo.

1. **Settings** → **Environments** (left sidebar) → **New environment**. The name becomes part of AWS resource names, so: 2 to 20 lowercase letters, digits and hyphens, starting with a letter, not ending with a hyphen, and not `bootstrap`. It can't be renamed later (a new name is a new, empty copy). → **Configure environment**.
2. Under **Environment variables** → **Add environment variable**, for each of these that applies:

   | Name                       | Value                                                                                                                         |
   | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
   | `DEPLOY_ON`                | `main`: deploy on every push to `main` (`dev`). `tag`: deploy on every tag push (clients). Not set: only by hand.             |
   | `ALLOWED_REDIRECT_ORIGINS` | Comma-separated extra origins the auth emails may link to and the APIs accept (CORS). `http://localhost:3000` for `dev` only. |
   | `DOMAIN_NAME`              | Only to override the repo variable ([Custom domain](#custom-domain)). Empty: this environment keeps its `cloudfront.net` URL. |
   | `AWS_ROLE_ARN`             | Only to deploy this environment to a different account than the repo variable's.                                              |
   | `AWS_REGION`               | Same, for the region.                                                                                                         |

3. Leave **Deployment protection rules** and **Deployment branches and tags** as they are. Every push runs a short job in every environment to read its `DEPLOY_ON`, and those rules apply to it too: required reviewers would ask for approval on each push, and a branch or tag rule would fail the runs it doesn't match.
4. Deploy it the first time by hand ([below](#from-github-actions-normal-way)), then [create its first admin user](#create-the-first-admin-user).

Deleting the GitHub environment stops deploying it but leaves its stack in AWS.

### Custom domain

With a `DOMAIN_NAME` variable (e.g. `w-cleaner.com`), each environment is served at `https://<env>.<DOMAIN_NAME>` (`dev.w-cleaner.com`, `evil-corp.w-cleaner.com`, ...), with its APIs at `https://api.<env>.<DOMAIN_NAME>` and `https://admin.<env>.<DOMAIN_NAME>` (AdminQueries). Set it once as a **repository** variable ([Configure a GitHub repo](#configure-a-github-repo), step 3) and every environment uses it; an environment variable of the same name overrides it. Without it, environments use their `https://<something>.cloudfront.net` URL.

**Requires:** a public Route 53 hosted zone for exactly that domain, in the account the environments deploy to.

On each deploy `deploy.sh` finds the zone, then deploys `wcleaner-<env>-certificate` to **us-east-1** (CloudFront only takes certificates from there, whatever the region of the rest): an ACM certificate for `<env>.<DOMAIN_NAME>`, validated through a DNS record it adds to the zone. The first time, that waits for the certificate to be issued, usually a few minutes. Then `wcleaner-<env>` puts the name on the CloudFront distribution and adds the `A`/`AAAA` records. The API stack does the same for the two APIs, with its own certificate for `api.` and `admin.` (regional API domains take one from their own region, so it lives in the stack). `AppUrl`, `ApiUrl` and `AdminQueriesUrl`, and with them the email links, CORS and the front-end build, switch to the new URLs. The APIs' `execute-api` URLs keep working too.

- If the zone already has a record for one of the three names (Amplify may have made some), or another CloudFront distribution uses that name, the deploy fails: remove the old one first.
- Removing the domain later puts the environment back on its `cloudfront.net` URL; `wcleaner-<env>-certificate` stays in us-east-1 until an admin deletes it.

## Deploy an environment

### From GitHub Actions (normal way)

**When:** automatically, or by hand from Actions → **Deploy** → **Run workflow** → pick the environment (deploys it whatever its `DEPLOY_ON`).

- A push to `main` deploys every environment with `DEPLOY_ON` = `main`.
- A tag push (`git tag v1.4.0 && git push origin v1.4.0`) deploys every environment with `DEPLOY_ON` = `tag`, with the tagged code.

A run lists the environments and checks the Lambda code (typecheck and tests). Then, for each environment, a **check** job reads its `DEPLOY_ON` and decides (it says why in its log; a wrong value fails it), and a **deploy** job, only if it does, runs **Deploy infra** and **Deploy front-end** ([below](#deploy-the-front-end)). The first ends with `Successfully created/updated stack - wcleaner-<env>` (or `No changes to deploy`) and the stack outputs; the second with `Front-end published: <AppUrl>`. Environments deploy in parallel, and one failing doesn't stop the others.

### Locally

**When:** while developing a new nested stack. It runs the same script as CI.

**Requires:** AWS CLI v2, [`jq`](https://jqlang.org/), Node 24 and Yarn (`deploy.sh` builds the Lambda code in `backend/functions`), and a profile in the bootstrapped account with at least the deployer role's permissions (an admin profile works).

```sh
export AWS_PROFILE=<profile>
export AWS_DEFAULT_REGION=<bootstrap region>
aws sts get-caller-identity

infra/scripts/deploy.sh <env>
```

The script prints the account and region first: Ctrl-C if they're wrong. It's safe to re-run with no changes.

Parameters come from environment variables named like the GitHub ones (`ALLOWED_REDIRECT_ORIGINS=... infra/scripts/deploy.sh dev`). One you don't set keeps the stack's current value, so a plain `deploy.sh dev` doesn't undo what CI set.

This deploys the infra only, including the Lambdas and the two HTTP APIs (their URLs are the `ApiUrl` and `AdminQueriesUrl` outputs). To publish the front-end too, see [Deploy the front-end](#deploy-the-front-end).

## Deploy the front-end

**When:** after the infra of the environment is deployed, and every time the front-end code changes. The workflow does it right after the infra; locally it's a separate script.

The front-end is a static build served from a private S3 bucket through CloudFront. `infra/scripts/deploy-frontend.sh <env>` is the only way to publish it:

1. Reads `UserPoolId`, `UserPoolClientId`, `AppUrl`, `ApiUrl`, `AdminQueriesUrl`, `WebBucketName` and `DistributionId` from the `wcleaner-<env>` outputs (and stops with "Deploy the infra first" if one is missing).
2. Builds the app with `VITE_SWITCH_TO_NEW_INFRA=true` and those values (see [Against our own Cognito pool](#against-our-own-cognito-pool-no-amplify)), so the build talks to this environment's pool.
3. Uploads `build/` to the web bucket: the hashed files in `assets/` first, cached for a year; everything else (`index.html`, ...) with `no-cache`, deleting what's gone. Old `assets/` files are left on purpose, so a tab still open on the previous build keeps working.
4. Invalidates the CloudFront cache (`/*`) and prints the URL. The invalidation takes a few minutes; the new version can take that long to show up.

**`AppUrl`** is the front-end's URL: `https://<env>.<DOMAIN_NAME>` with a [custom domain](#custom-domain), `https://<something>.cloudfront.net` otherwise. It's an output of `wcleaner-<env>` (`aws cloudformation describe-stacks --stack-name wcleaner-<env> --query "Stacks[0].Outputs[?OutputKey=='AppUrl'].OutputValue" --output text`). It is **not** a parameter: the stack creates the CloudFront distribution and passes its URL to the auth stack, so the links in the invitation and password reset emails point at the front-end that uses that pool.

**Locally** (same requirements as [deploying locally](#locally), and permissions to upload to the web bucket and invalidate the distribution, which the deployer role has):

```sh
export AWS_PROFILE=<profile>
export AWS_DEFAULT_REGION=<bootstrap region>
infra/scripts/deploy-frontend.sh dev
```

## Create the first admin user

**When:** once per environment, after its first deploy. The new user pool starts empty, there's no sign-up page, and only an `Admin` can create users from the app. Needs console access to the account.

1. Find the pool: it's the `UserPoolId` output of `wcleaner-<env>` (the pool is named `wcleaner-<env>`; `wcleaner_user_pool` is Amplify's, leave it alone).
2. In the AWS console, open **Amazon Cognito** → **User pools** → `wcleaner-<env>` → **Users** → **Create user**:
   - **Invitation message:** Send an email invitation.
   - **Email address:** the admin's email, and tick **Mark email address as verified**.
   - **Temporary password:** Generate a password.
   - **Create user**.
3. **Groups** tab → `Admin` → **Add user to group** → pick the user → **Add**.

The invitation email has the subject `Welcome to the WCleaner app`, the temporary password and a link to `<AppUrl>/log-in`, the front-end of the same environment ([Deploy the front-end](#deploy-the-front-end)). The first sign-in asks for a new password.

## Add a parameter

Everything that differs between environments is a parameter of `infra/main.yaml`, set from a variable of the GitHub environment; the templates never check which environment they're in.

`AppUrl` isn't one of them: it's an output of the hosting stack.

1. Add it to `Parameters` in `infra/main.yaml` (and pass it to the nested stacks that need it), with a `Default`: environments that don't set the variable get it.
2. In `infra/scripts/deploy.sh`, map a variable to it, like `ALLOWED_REDIRECT_ORIGINS` (`add_param`), and list it in the comment at the top.
3. In `.github/workflows/deploy-environment.yml`, pass it to the **Deploy infra** step (`NAME: ${{ vars.NAME }}`).
4. Add it to the table in [Add an environment](#add-an-environment), and set it on the environments that need it **before** merging. No secrets: store the name of an SSM parameter / Secrets Manager secret instead.
