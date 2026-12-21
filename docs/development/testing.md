# wCleaner — Testing

## 1. Purpose and Scope

This document describes the existing testing infrastructure, conventions, reusable helpers and validation workflows in wCleaner.

It provides a practical reference for selecting appropriate tests, extending existing suites and evaluating proposed changes.

Testing evidence is classified as follows:

| Classification        | Meaning                                                      |
| --------------------- | ------------------------------------------------------------ |
| Configured capability | Defined by project configuration                             |
| Existing test         | A test file or suite exists                                  |
| Verified assertion    | An assertion is present in inspected test code               |
| Executed result       | A test was actually executed and its result recorded         |
| Unverified behaviour  | Available evidence does not establish the expected behaviour |

The existence of a test does not establish that it passes or provides complete coverage.

Current source code, package scripts and test configuration remain authoritative.

See [Architecture](architecture.md) for application structure and [Coding Standards](coding-standards.md) for general implementation conventions.

## 2. Testing Strategy and Boundaries

wCleaner uses different testing approaches across frontend components, frontend services and backend functions.

| Testing area                 | Existing approach                     |
| ---------------------------- | ------------------------------------- |
| React components and pages   | Cypress component testing             |
| Frontend services and hooks  | Vitest                                |
| Backend functions            | Vitest and Supertest                  |
| HTTP interactions in Cypress | Cypress interception and shared mocks |
| Backend AWS dependencies     | AWS SDK Client Mock                   |
| Reusable frontend test data  | Fixtures and model factories          |

Select the testing approach used by the closest comparable implementation.

Tests should establish observable behaviour, including relevant successful operations, loading states, validation, errors and permission boundaries.

Distinguish between:

- Component presentation and interaction.
- Frontend service and hook behaviour.
- Backend request handling and authorization.
- Mocked dependency behaviour.
- Actual deployed infrastructure behaviour.

Mocked application tests do not establish production integration or deployed permissions.

## 3. Testing Toolchain and Configuration

### Frontend

The frontend uses:

- Cypress for component and end-to-end testing.
- Vitest for service and other unit-level tests.
- Testing Library utilities where applicable.

Cypress configuration and support files define component and end-to-end testing environments.

Vitest configuration establishes the frontend test runner and its execution environment.

### Backend

Backend tests use Vitest and Supertest.

AWS SDK Client Mock supplies controlled behaviour for AWS SDK dependencies.

The business and administrative applications have different test setup arrangements.

### Package scripts

Existing root scripts include:

| Command                             | Configured operation                          |
| ----------------------------------- | --------------------------------------------- |
| `yarn test`                         | Start Vitest using its default execution mode |
| `yarn test:ci`                      | Invoke Vitest with `--passWithNoTests`        |
| `yarn cypress:open`                 | Open Cypress                                  |
| `yarn cypress:open:component`       | Open Cypress component testing                |
| `yarn cypress:run`                  | Run Cypress in its default E2E mode           |
| `yarn cypress:run:component`        | Run Cypress component tests                   |
| `yarn --cwd backend/functions test` | Run backend Vitest tests                      |

The backend package invokes the root Vitest installation through:

`yarn --cwd ../.. vitest run backend/functions`

Verify the applicable package script and configuration before selecting a command.

## 4. Frontend Component Testing

Component and page tests commonly use colocated `.cy.tsx` files.

Representative test locations include:

- `src/components/`
- `src/pages/`

Cypress component tests exercise rendered React components and their interactions.

### Mounting

Shared mounting is provided through `cy.mountWithProviders()`.

The helper supplies the application context required by the component under test.

Use the shared mount infrastructure rather than manually reconstructing providers when the existing helper supports the required scenario.

### Assertions

Existing component tests verify behaviours such as:

- Rendered content and visibility.
- User interaction.
- Form validation.
- Callback invocation.
- Request initiation.
- Loading and error presentation.
- Permission-dependent rendering.

A rendered component alone does not establish the correctness of its service or backend dependencies.

### Isolation

Tests should control authentication, router state, remote data and relevant component properties.

Use the existing provider options and fixtures to avoid unnecessary setup duplication.

## 5. Frontend Service and Hook Testing

Frontend service and hook tests use Vitest.

Existing service tests include colocated `.test.ts` files.

A representative reference is:

`src/services/apiFetch.test.ts`

### Services

Service tests can verify:

- Request construction.
- HTTP method and parameters.
- Response handling.
- Error propagation.
- Invalid response behaviour.

Test the service contract independently from the component presentation when appropriate.

### Hooks

Existing domain hooks encapsulate SWR retrieval, pagination and mutation behaviour.

Where hooks are tested, inspect their existing test setup and mocking conventions before introducing another approach.

Relevant concerns include:

- Initial loading.
- Successful retrieval.
- Request errors.
- Pagination continuation.
- Mutation outcomes.
- Cache revalidation.

The existence of a service test does not establish equivalent coverage of every hook consuming that service.

## 6. Cypress End-to-End Testing

Cypress end-to-end testing is configured separately from component testing.

Existing commands include:

- `yarn cypress:open`
- `yarn cypress:run`

E2E suites exercise application workflows through the configured browser environment.

Distinguish E2E coverage from component testing and isolated service tests.

Do not infer complete workflow coverage from the existence of individual component suites.

Inspect the relevant Cypress configuration and existing E2E specifications before extending this testing area.

## 7. Cypress Support Infrastructure

Shared Cypress infrastructure is organised under `cypress/support/`.

| Reference                        | Responsibility                                            |
| -------------------------------- | --------------------------------------------------------- |
| `component.ts`, `component.d.ts` | Component support, command registration and Cypress types |
| `TestProviders.tsx`              | Shared React providers                                    |
| `TestProviders.cy.tsx`           | Provider infrastructure tests                             |
| `mount.tsx`                      | Shared component mounting                                 |
| `commands.ts`, `constants.ts`    | Custom commands and shared constants                      |
| `api/`                           | HTTP interception and domain mocks                        |
| `ui/`                            | Reusable interactions and assertions                      |

### Shared mounting

`cy.mountWithProviders()` is registered in `component.ts` and delegates to `mountWithProviders` in `mount.tsx`.

The shared composition includes:

- Material UI `ThemeProvider`.
- Dayjs `LocalizationProvider`.
- `SWRConfig`.
- React Router `MemoryRouter`.
- `AuthContext.Provider`.

`TestProviderOptions` defines:

| Option           | Responsibility                     |
| ---------------- | ---------------------------------- |
| `isAdmin`        | Simulated administrator membership |
| `auth`           | Authentication context overrides   |
| `initialEntries` | Initial router entries             |
| `initialIndex`   | Initial router position            |
| `swrConfig`      | SWR configuration overrides        |

`MountWithProvidersOptions` additionally exposes Cypress `mountOptions`.

The default route is `/`.

### Reusable UI helpers

Located under `cypress/support/ui/`:

| Module            | Functionality                                 |
| ----------------- | --------------------------------------------- |
| `inputs.ts`       | Text and number input helpers                 |
| `selects.ts`      | Selection and value assertions                |
| `autocomplete.ts` | Autocomplete selection and clearing           |
| `datePicker.ts`   | Date selection and clearing                   |
| `dialogs.ts`      | Dialog interactions                           |
| `assertions.ts`   | Callback, request and presentation assertions |

`index.ts` provides shared exports.

Inspect helper implementations before relying on assumptions about their selectors, retry behaviour or assertions.

## 8. Fixtures and Test Data Factories

### Factories

`src/factories/` contains Fishery and Faker-based model factories.

| File           | Exports                                          |
| -------------- | ------------------------------------------------ |
| `customers.ts` | `customerFactory`, `customerToFormValuesFactory` |
| `job.ts`       | `jobFactory`                                     |

Factory availability does not establish usage across every domain workflow.

### Fixtures

Reusable Cypress data is located under `cypress/fixtures/`.

Existing resources cover:

- Customers.
- Addresses.
- Jobs.
- Job types.
- Invoices.
- Users.
- Files.

The directory also contains `test-image.png`.

`index.ts` provides shared fixture exports.

`jobs.ts` includes:

- `createTestJob`
- `FIRST_JOB`
- `SECOND_JOB`
- `CREATED_JOB`
- `UPDATED_JOB`
- `JOBS`

### Data stability

Generated factory data and explicit fixture values coexist.

Use deterministic values or existing overrides when assertions depend on identifiers, dates, amounts or domain relationships.

Keep reusable data separate from HTTP interception and UI interactions.

Scenario-specific data may remain within its suite when reuse is unnecessary.

## 9. API Interception and Mocking

Shared API mocking is organised under `cypress/support/api/`.

### Interception infrastructure

`intercept.ts` exports:

- `setupApiMocks()`
- `mockApi()`

`setupApiMocks()` registers unexpected-request detection for the configured test hostname and handles `OPTIONS` requests using shared CORS headers.

Register it before endpoint-specific mocks.

Preserve unexpected-request detection when extending mocked scenarios.

### Generic API mocks

`mockApi()` supports:

| Option       | Purpose                            |
| ------------ | ---------------------------------- |
| `method`     | HTTP method; defaults to `GET`     |
| `pathname`   | Request pathname                   |
| `query`      | Optional query matching            |
| `statusCode` | Response status; defaults to `200` |
| `body`       | Optional response body             |
| `delay`      | Response delay; defaults to zero   |
| `headers`    | Additional response headers        |
| `alias`      | Cypress intercept alias            |

The helper matches the configured test hostname and applies shared CORS response headers.

### Domain-specific mocks

Domain mocks include customers, addresses, jobs, job types, invoices, users and storage.

`types.ts` provides shared mock configuration types and supporting logic.

`mockJobs` in `jobs.ts` handles customer job retrieval through:

`/customers/${customerId}/jobs`

It supports job data, continuation tokens, query matching, response status, delays, aliases and response overrides.

Its default alias is `getJobs`.

### Request verification

Existing suites synchronise with intercepted requests using aliases:

```ts
cy.wait("@getJobs");
```

`cypress/support/ui/assertions.ts` provides:

- `assertRequestCount` and `assertNoRequests`.
- `assertResponseStatus`.
- `assertRequestBody` and `assertRequestBodyIncludes`.

Inspect matching criteria and response contracts before reusing mocks for different scenarios.

## 10. Backend Testing

Backend tests are located under `backend/functions/` and use Vitest, Supertest and AWS SDK Client Mock.

### Business API

`backend/functions/api/src/testing.ts` provides shared test infrastructure:

| Export                                        | Responsibility                               |
| --------------------------------------------- | -------------------------------------------- |
| `app`                                         | Test application created through `createApp` |
| `dynamo`, `cognito`                           | Mocked AWS clients                           |
| `asAdmin`, `asUser`, `asAnonymous`            | Controlled caller claims                     |
| `resetMocks`                                  | Shared mock initialisation and reset         |
| `seed`                                        | Test entity preparation                      |
| `USERS`, `userInfo`                           | Controlled user information                  |
| `NOW`, `T0`, `HOUR`                           | Shared time references                       |
| `customerItem`, `customerJson`, `addressItem` | Entity construction                          |

`resetMocks()` resets shared client mocks and restores administrator claims.

Representative suites cover customers, addresses, jobs, job types, invoices, billing, notes, settings and miscellaneous endpoints under `backend/functions/api/src/`.

### Administrative API

`backend/functions/admin-queries/src/app.test.ts` creates its own application with controlled caller claims and a mocked Cognito client.

Its setup differs from the shared Business API testing infrastructure.

### Other backend suites

Additional tests include:

- `backend/functions/shared/caller.test.ts`
- `backend/functions/shared/local.test.ts`
- `backend/functions/custom-message/src/index.test.ts`

Inspect each application's setup before sharing infrastructure between backend functions.

## 11. Authentication and Authorization Testing

### Frontend authentication

`TestProviders` defaults to authenticated administrator state:

- `isAdmin: true`.
- `authStatus: "authenticated"`.
- `user: null`.
- Administrator membership in the `Admin` group.

The `auth` option overrides individual context properties.

Setting `isAdmin: false` changes simulated group membership; it does not create an unauthenticated session.

`TestProviders.cy.tsx` covers default administrator access, non-administrator access, custom authentication state and initial routes.

### Backend authorization

Business API tests control caller claims through:

- `asAdmin()`
- `asUser()`
- `asAnonymous()`

`backend/functions/api/src/jobs.test.ts` includes explicit HTTP `401` and `403` assertions.

Preserve the identity and resource relationships required by the affected endpoint when preparing permission tests.

### Verification boundaries

Frontend visibility assertions establish presentation behaviour.

Backend response assertions establish the outcome of the tested application scenario with supplied claims.

Neither establishes effective production permissions or the complete authentication lifecycle of a deployed system.

## 12. Asynchronous Behaviour and SWR

`TestProviders.tsx` creates an SWR cache using:

```tsx
useState(() => new Map());
```

The shared SWR configuration supplies:

| Option                  | Default testing value   |
| ----------------------- | ----------------------- |
| `provider`              | Provider-instance cache |
| `shouldRetryOnError`    | `false`                 |
| `revalidateOnFocus`     | `false`                 |
| `revalidateOnReconnect` | `false`                 |
| `dedupingInterval`      | `0`                     |

The `swrConfig` option can override these settings.

Existing asynchronous workflows use intercepted requests, rendered changes and callback assertions to observe completion.

Shared helpers include:

- `assertLoading`
- `assertNotLoading`

Controlled response delays can expose intermediate loading states.

Prefer observable completion conditions over arbitrary waiting periods, following the project's testing instructions.

Cache creation is established by the provider implementation. Independent assertions for every cross-mount isolation scenario and mutation invalidation target have not been established.

## 13. Error and Negative-Path Testing

Existing tests address different failure paths across application layers.

| Area                  | Representative scenario                      |
| --------------------- | -------------------------------------------- |
| Configuration         | Missing or invalid configuration values      |
| HTTP transport        | Unsuccessful responses and invalid JSON      |
| Authentication client | Cognito errors and network failures          |
| Component interaction | Validation and visible error states          |
| Backend authorization | Missing identity or insufficient permissions |
| API interception      | Unexpected requests to the test hostname     |

Shared assertions include:

- `assertAlert` for visible alert messages.
- `assertCalledOnce` and `assertNotCalled` for callbacks.
- `assertCalledWithExactly` and `assertLastCallArgs` for arguments.
- `resetStubHistory` for controlled callback history.
- `assertNoRequests` for request absence.

Select assertions that establish the relevant failure outcome, including prevented operations where applicable.

An error response fixture alone does not establish that the interface handles the response correctly.

## 14. Test Organisation and Naming

| Test responsibility      | Existing location or naming                 |
| ------------------------ | ------------------------------------------- |
| Component and page tests | Colocated `.cy.tsx` files                   |
| Frontend Vitest tests    | Colocated `.test.ts` files                  |
| Backend Vitest tests     | `.test.ts` files under `backend/functions/` |
| Shared Cypress support   | `cypress/support/`                          |
| Reusable test data       | `cypress/fixtures/`                         |
| Model factories          | `src/factories/`                            |
| Domain HTTP mocks        | `cypress/support/api/`                      |
| Shared UI interactions   | `cypress/support/ui/`                       |

Existing suites use descriptive scenario names and group related behaviour through `describe` blocks.

Preserve local naming, import and setup conventions when extending a suite.

See [Coding Standards](coding-standards.md) for general TypeScript and file organisation conventions.

## 15. Execution and Validation Workflows

### Available scripts

Run the following commands from the repository root unless otherwise specified.

| Command                             | Configured operation                          |
| ----------------------------------- | --------------------------------------------- |
| `yarn test`                         | Start Vitest using its default execution mode |
| `yarn test:ci`                      | Invoke Vitest with `--passWithNoTests`        |
| `yarn cypress:open`                 | Open Cypress                                  |
| `yarn cypress:open:component`       | Open Cypress component testing                |
| `yarn cypress:run`                  | Run Cypress in its default E2E mode           |
| `yarn cypress:run:component`        | Run Cypress component tests                   |
| `yarn --cwd backend/functions test` | Run backend Vitest tests                      |

The backend package invokes the root Vitest installation through:

`yarn --cwd ../.. vitest run backend/functions`

### Targeted validation

Examples using existing suite paths:

```bash
yarn vitest run src/services/apiFetch.test.ts
```

```bash
yarn vitest run backend/functions/api/src/jobs.test.ts
```

```bash
yarn cypress:run:component --spec "src/components/CustomerJobs/CustomerJobs.cy.tsx"
```

These commands illustrate manual validation options. Their inclusion does not record an execution result.

### Pre-commit validation

The configured `.husky/pre-commit` sequence is:

```bash
yarn lint-staged && yarn test:ci
```

This sequence contains no explicit Cypress invocation.

`--passWithNoTests` allows Vitest to complete successfully when no tests are discovered. Check the reported suite and test counts.

### Interpreting results

Review selected files, discovered tests, failures, skipped cases and the execution environment before reporting a validation outcome.

Distinguish existing failures from regressions introduced by a change.

Test runners and staged-file tooling may generate or modify files. Execution remains subject to the project's development and permission rules.

## 16. Coverage, Limitations and Known Gaps

Test presence, assertion coverage and runtime results are separate evidence.

No verified numerical coverage report is established by this reference.

Areas requiring additional evidence include:

- Complete Cypress E2E workflows.
- Isolated domain hook behaviour.
- The production authentication provider lifecycle.
- SWR isolation across multiple mounts and individual invalidation targets.
- Selected calendar boundaries and assignment grouping cases.
- Performance calculations and financial rounding scenarios.
- Frontend billing presentation and selected customer note workflows.
- Direct Lambda event-to-response adaptation.
- Equivalent coverage of alternative backend implementations.
- Effective deployed infrastructure permissions.

These qualifications describe limits of available evidence. They do not establish that every listed behaviour lacks tests.

### Temporary storage diagnostics

`src/components/CustomerFiles/CustomerFiles.cy.tsx` contains a group named `Storage diagnostics`, explicitly marked as temporary.

It includes HTTP storage interception and signed URL adapter diagnostics.

These tests are temporary investigation material. Their long-term retention remains a separate development decision.

### Execution status

This document records infrastructure and identified test behaviour.

Current pass rates, failure counts and coverage percentages require independent execution evidence.

## 17. Reusable Testing Checklist

Before proposing or reviewing a testing change:

- [ ] Identify the affected application layer and behaviour.
- [ ] Locate the closest comparable test suite.
- [ ] Select the existing runner appropriate to that suite.
- [ ] Inspect relevant fixtures, factories and shared helpers.
- [ ] Reuse existing providers and mounting options where applicable.
- [ ] Confirm authentication state and permission assumptions.
- [ ] Preserve routing and cache isolation.
- [ ] Register unexpected-request detection before domain mocks.
- [ ] Match existing HTTP request and response contracts.
- [ ] Keep assertion-dependent test data deterministic.
- [ ] Check successful operations and relevant failure paths.
- [ ] Cover loading and empty states where applicable.
- [ ] Check callbacks, requests and observable outcomes.
- [ ] Preserve existing assertions and regression coverage.
- [ ] Identify indirect coverage and remaining uncertainties.
- [ ] Select relevant targeted and broader validation commands.
- [ ] Record which validations were actually executed.
- [ ] Report observed results separately from proposed validation.
