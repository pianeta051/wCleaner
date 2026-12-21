# wCleaner — Architecture

## 1. Purpose and Scope

This document describes the existing wCleaner application architecture.

Its purpose is to help developers and development assistants locate relevant
implementations, understand their relationships and identify existing
functionality before analysing development changes.

The repository source is the authoritative implementation reference.

Infrastructure declarations describe configured resources. Effective deployment,
runtime behaviour and environment-specific configuration require separate evidence.

## 2. Application Overview

wCleaner is a cleaning business management application covering customer
administration, scheduling, work assignments, invoicing and payments.

Its principal business domains include:

- Customers, cleaning addresses, frequencies and due cleanings.
- Jobs, job types, assignments and calendar scheduling.
- Job status, payment information and user performance.
- Invoices, invoice numbering, billing and invoice settings.
- Customer notes and file references.
- Authentication, user administration and profile management.

```mermaid
flowchart TD
    UI[React application] --> Auth[Authentication client]
    UI --> Hooks[Domain hooks and SWR]
    Hooks --> Services[Domain services]
    Services --> Transport[Configured transport]
    Transport --> TS[TypeScript APIs]
    Transport --> AMP[Amplify-associated APIs]
    Transport --> Storage[Storage integration]
    Auth --> Cognito[Cognito]
    TS --> Cognito
    AMP --> Cognito
    TS --> DB[DynamoDB]
    AMP --> DB
```

The diagram represents logical dependencies. The active integration paths depend
on application configuration and the infrastructure available in each environment.

## 3. Technology Stack

| Area               | Existing technologies                                            |
| ------------------ | ---------------------------------------------------------------- |
| Frontend           | React, TypeScript, Vite, React Router                            |
| Presentation       | Material UI, styled-components, CSS                              |
| Forms              | Formik, Yup                                                      |
| Server state       | SWR, SWRInfinite, SWRMutation                                    |
| Calendar and dates | React Big Calendar, Dayjs, Moment, native Date                   |
| Authentication     | Amazon Cognito, AWS Amplify, direct Cognito client               |
| Backend            | Node.js, Express, TypeScript and JavaScript                      |
| AWS integration    | Lambda, API Gateway, DynamoDB, Cognito and S3                    |
| Infrastructure     | CloudFormation and Amplify-associated resources                  |
| Testing            | Cypress, Vitest, Testing Library, Supertest, AWS SDK Client Mock |

Frontend dependency declarations and resolutions are recorded in `package.json`
and `yarn.lock`. The TypeScript backend has its own manifest and lockfile under
`backend/functions/`.

The Amplify-associated implementations have separate dependency declarations.
Declared and locked versions do not establish installed or deployed versions.

## 4. Repository Structure

| Path                        | Responsibility                                     |
| --------------------------- | -------------------------------------------------- |
| `src/index.tsx`             | React application entry point                      |
| `src/App.tsx`               | Root application composition                       |
| `src/config.ts`             | Application configuration                          |
| `src/routes/`               | Route registration and guards                      |
| `src/pages/`                | Page-level application composition                 |
| `src/components/`           | Shared and feature-specific components             |
| `src/context/`              | React contexts and consumer hooks                  |
| `src/hooks/`                | Domain retrieval, mutations and utility hooks      |
| `src/services/`             | Domain services and transport abstractions         |
| `src/services/auth/`        | Authentication client implementations              |
| `src/types/types.ts`        | Shared frontend domain models                      |
| `src/helpers/`              | Domain transformations                             |
| `src/utils/`                | Calculations, date handling and utilities          |
| `src/theme/`                | Material UI theme configuration                    |
| `src/factories/`            | Generated test data                                |
| `backend/functions/`        | CloudFormation-associated TypeScript functions     |
| `backend/functions/shared/` | Shared execution and caller functionality          |
| `amplify/backend/`          | Amplify-associated backend resources               |
| `infra/`                    | CloudFormation templates and deployment scripts    |
| `migrations/`               | Independent migration and data-processing scripts  |
| `cypress/`                  | Cypress fixtures and shared testing infrastructure |
| `.github/workflows/`        | GitHub Actions workflow declarations               |

Root configuration includes `vite.config.js`, `tsconfig.json`,
`eslint.config.js` and `cypress.config.ts`.

## 5. Frontend Architecture

### 5.1. Application initialization

`index.html` loads the application through `src/index.tsx`.

Initialization includes configuration-dependent Amplify integration and React
rendering. `src/App.tsx` composes the application providers.

The principal hierarchy is:

```text
React.StrictMode
└── App
    └── LocalizationProvider (AdapterDayjs)
        └── ThemeProvider
            └── AuthProvider
                └── BrowserRouter (after authentication resolution)
                    └── AppRoutes
```

`src/theme/index.ts` supplies the application theme.

### 5.2. Routing and navigation

`src/routes/AppRoutes.tsx` composes authentication and application routes.

| File under `src/routes/`  | Responsibility                                            |
| ------------------------- | --------------------------------------------------------- |
| `AuthenticatedRoute.tsx`  | Restricts navigation to authenticated users               |
| `UnAuthenticateRoute.tsx` | Provides `UnAuthenticatedRoute` for unauthenticated flows |
| `AdminRoute.tsx`          | Checks administrator membership                           |

Authenticated application routes are organized under `/admin`.

The application uses both conditional route registration and explicit guards.
Administrators and non-administrators have different default destinations.

`src/components/TopBar/TopBar.tsx` participates in role-dependent navigation.
Existing layouts include `AdminLayout`, `AdminLayoutFullWidth` and `BillingLayout`.

### 5.3. Pages and components

Pages coordinate feature components, retrieval hooks and presentation state.
Individual feature components can also own retrieval and mutation operations.

Forms commonly use Formik and Yup. Existing components include dedicated forms,
shared fields, selectors, autocomplete controls, tables and dialogs.

Presentation combines Material UI theme configuration, `sx`, adjacent styling
modules and feature-specific styling.

## 6. Frontend State and Data Flow

### 6.1. State ownership

| State                                   | Existing mechanism                   |
| --------------------------------------- | ------------------------------------ |
| Dialogs, selections and display options | Component-local React state          |
| Derived collections and calculations    | Direct calculations and `useMemo`    |
| Authentication and group membership     | `AuthContext`                        |
| Form values, validation and submission  | Formik                               |
| Retrieved resources and collections     | SWR                                  |
| Paginated collections                   | SWRInfinite                          |
| Mutation operations                     | SWRMutation and direct service calls |
| Navigation and calendar parameters      | React Router and URL state           |

### 6.2. Retrieval and mutation

```mermaid
flowchart LR
    Component[Page or component] --> Hook[Domain hook]
    Hook <--> Cache[SWR cache]
    Hook --> Service[Domain service]
    Service --> Client[Transport client]
    Client --> API[API endpoint]
```

This represents a common retrieval flow. Direct service calls and
parent-supplied refresh callbacks also exist.

Representative hooks under `src/hooks/` include:

| Hook                              | Responsibility                   |
| --------------------------------- | -------------------------------- |
| `Customers/useCustomer.ts`        | Customer retrieval by slug       |
| `Customers/useCustomers.ts`       | Searchable customer collection   |
| `Customers/useCustomerSearch.ts`  | Debounced customer search        |
| `Jobs/useJobs.ts`                 | General job collection           |
| `Jobs/useCustomerJobs.ts`         | Customer-specific job collection |
| `Invoices/useInvoicesInfinite.ts` | Paginated invoice retrieval      |
| `Invoices/useCustomerInvoices.ts` | Customer-specific invoices       |
| `Users/useUsers.ts`               | Administrative user collection   |

### 6.3. Cache relationships

Existing keys include `["customer", slug]`, `["users"]` and
`["invoice", customerId, jobId]`.

Collection keys include filters, ordering, continuation tokens and pagination
options according to the domain.

Mutation implementations use cache population, predicate-based revalidation,
serialized infinite keys and explicit refresh callbacks.

`src/hooks/Jobs/useUpdateJobStatus.ts` is a representative mutation reference.

Pagination termination, aggregation, deduplication and loading semantics vary
between hooks. Similarly named hooks can expose different contracts.

## 7. Backend Architecture

The CloudFormation-associated backend contains three principal applications.

| Path under `backend/functions/` | Responsibility                |
| ------------------------------- | ----------------------------- |
| `api/src/`                      | Business Express API          |
| `admin-queries/src/`            | Administrative Express API    |
| `custom-message/src/`           | Cognito custom-message Lambda |

The business and administrative applications expose `createApp` factories.
Their Lambda entry points and local execution adapters supply execution context.

Shared functionality under `backend/functions/shared/` includes:

- `lambda.ts` — `createHandler` and Lambda integration.
- `local.ts` — `createLocalGateway`, `startLocal` and local authentication.
- `caller.ts` — `parseGroups`, `callerFromClaims` and `attachCaller`.

The business API is organized under `backend/functions/api/src/`.

| Module              | Responsibility                                            |
| ------------------- | --------------------------------------------------------- |
| `app.ts`            | Express middleware, router and error-handler registration |
| `http.ts`           | Request extraction, `requireCaller` and `requireAdmin`    |
| `authentication.ts` | Job assignment enrichment through `getJobUsers`           |
| `routes/`           | Domain-specific HTTP handlers                             |
| `db/`               | DynamoDB persistence operations                           |
| `mappers.ts`        | Persistence and domain transformations                    |
| `types.ts`          | Backend representations                                   |
| `errors.ts`         | Business API error classes and handling                   |
| `token.ts`          | Continuation-token serialization                          |

The administrative API registers routes directly in `admin-queries/src/app.ts`
and delegates Cognito operations to `admin-queries/src/cognito.ts`.

## 8. API and Service Boundaries

Frontend services reside under `src/services/`.

| Module              | Responsibility                                            |
| ------------------- | --------------------------------------------------------- |
| `apiFetch.ts`       | `createApiFetch`, authenticated Fetch requests and errors |
| `dataApi.ts`        | Business API transport selection and HTTP operations      |
| `adminQueries.ts`   | Administrative API transport                              |
| `files.ts`          | File upload, URL retrieval and deletion                   |
| `auth/index.ts`     | Authentication client selection                           |
| `authentication.ts` | Authentication and administrative user operations         |
| `customers.ts`      | Customers, addresses, notes and file associations         |
| `jobs.ts`           | Jobs, job types and billing retrieval                     |
| `invoices.ts`       | Invoice retrieval and mutations                           |
| `setting.ts`        | Settings operations                                       |
| `error.ts`          | Error interpretation through `extractErrorCode`           |

The business API includes general and customer-scoped endpoints.

Representative contracts include `GET /customers`, `GET /jobs`,
`GET /customers/:customerId/jobs` and `GET /invoices`.

Job creation uses `POST /customers/:customerId/job`. Other job operations use
both singular and plural route forms. Exact methods and paths are defined in
`backend/functions/api/src/routes/`.

Administrative operations include `/listUsers`, `/createUser`,
`/addUserToGroup` and `/removeUserFromGroup`.

Business and administrative APIs use different error representations, including
`error` and `message` envelopes. Domain services can translate these responses.

## 9. Persistence and Domain Relationships

`infra/stacks/data.yaml` declares a DynamoDB single-table model using string
partition and sort keys named `PK` and `SK`.

```mermaid
flowchart TD
    Customer[Customer profile] --> Address[Cleaning addresses]
    Customer --> Job[Jobs]
    Address --> Job
    Customer --> Notes[Customer notes]
    Customer --> Files[File references]
    Job --> Invoice[Invoice attributes]
    Allocator[Invoice number allocation] --> Invoice
```

These relationships describe the logical domain model and its persistence
associations. Invoice information is stored with jobs.

| Entity           | Partition key           | Sort key              |
| ---------------- | ----------------------- | --------------------- |
| Customer profile | `customer_{customerId}` | `profile`             |
| Cleaning address | `customer_{customerId}` | `address_{addressId}` |
| Job              | `customer_{customerId}` | `job_{jobId}`         |
| Job type         | `job_type_{jobTypeId}`  | `definition`          |
| Invoice settings | `settings`              | `invoice`             |

Secondary indexes support customer lookup, job ordering, job types, invoices,
due-address retrieval and customer status queries.

Persistence helpers under `backend/functions/api/src/db/` include:

- `keys.ts` — `customerPk`, `addressSk`, `jobSk` and other key constructors.
- `paginate.ts` — `readPage` and `readAll`.
- `batch.ts` — batched retrieval and related-entity enrichment.
- `invoiceNumbers.ts` — invoice-number allocation and released numbers.

Domain modules construct AWS SDK commands, including conditional operations
and transactional invoice writes.

`backend/functions/api/src/mappers.ts` converts persistence representations
through functions including `mapCustomer`, `mapJob` and `mapInvoice`.

Frontend domain types, HTTP responses, form values and DynamoDB attributes
have distinct representations.

## 10. Authentication and Authorization

### 10.1. Authentication lifecycle

`src/components/AuthProvider/AuthProvider.tsx` manages authentication state.
`src/context/AuthContext.ts` exposes the context through `useAuth`.

`src/services/auth/index.ts` exports `authClient`. Its selection depends on
the direct Cognito configuration.

- `amplifyClient.ts` integrates with Amplify authentication.
- `cognitoClient.ts` implements the alternative Cognito client.
- `cognitoApi.ts` provides Cognito API communication.
- `tokenStore.ts` provides browser storage integration for the direct client.

The implementations have separate session restoration, persistence, refresh
and cleanup mechanisms.

### 10.2. Identity representations

| Identifier       | Existing responsibility                                       |
| ---------------- | ------------------------------------------------------------- |
| `sub`            | Cognito subject                                               |
| `userSub`        | Backend caller subject                                        |
| `userId`         | Context-dependent authentication or administrative identifier |
| `username`       | Cognito username representation                               |
| `Username`       | Administrative Cognito directory property                     |
| `User.id`        | Frontend administrative user identifier                       |
| `assignedTo`     | Assignment representation in frontend and HTTP contracts      |
| `assignedTo.sub` | Assignment subject used by frontend calculations              |
| `assigned_to`    | Stored DynamoDB assignment attribute                          |

`src/services/authentication.ts` maps administrative user representations.
Username, subject and administrative identifiers are not guaranteed to be
interchangeable across every account and implementation.

### 10.3. Authorization boundaries

The administrator group is `Admin`. Frontend checks include
`isInGroup("Admin")`, route guards and conditional rendering.

The CloudFormation API declarations include Cognito JWT authorizers.
Local execution uses a separately configured verification mechanism.

The business API applies caller, administrator and assignment-specific checks.
The administrative application registers administrator middleware.

Frontend visibility does not establish backend authorization. Access conditions
also vary between collection, individual-resource and mutation endpoints.

## 11. Infrastructure and Alternative Implementations

The repository contains CloudFormation-associated TypeScript applications
and Amplify-associated JavaScript implementations.

| Capability      | TypeScript function directory | Amplify function directory |
| --------------- | ----------------------------- | -------------------------- |
| Business API    | `api/`                        | `wCleanerApi/`             |
| Administration  | `admin-queries/`              | `AdminQueries0c37162b/`    |
| Custom messages | `custom-message/`             | `wcleanerCustomMessage/`   |

The respective roots are `backend/functions/` and `amplify/backend/function/`.

CloudFormation declarations include:

- `infra/bootstrap.yaml` — deployment bootstrap resources.
- `infra/main.yaml` — nested stack composition.
- `infra/stacks/auth.yaml` — Cognito resources.
- `infra/stacks/api.yaml` — API Gateway and Lambda integration.
- `infra/stacks/data.yaml` — DynamoDB resources and indexes.
- `infra/stacks/hosting.yaml` — frontend hosting resources.

`infra/scripts/` and `.github/workflows/deploy.yml` contain deployment-related
operations. `backend/functions/build.mjs` defines Lambda bundling.

The alternative implementations differ in application composition, dependencies,
authentication integration and selected API contracts. Feature parity and active
deployment selection cannot be inferred from their presence in the repository.

## 12. Business Domain Navigation

Frontend page paths below are relative to `src/pages/admin/`.
Backend module paths are relative to `backend/functions/api/src/`.

| Domain               | Frontend starting point                                | Backend starting point      |
| -------------------- | ------------------------------------------------------ | --------------------------- |
| Customers            | `customers/Customers/Customers.tsx`                    | `routes/customers.ts`       |
| Customer details     | `customers/CustomerDetails/CustomerDetails.tsx`        | `db/customers.ts`           |
| Cleaning addresses   | `customers/CustomerDetails/CustomerDetails.tsx`        | `routes/addresses.ts`       |
| Due cleanings        | `customers/addresses/DueCleanings.tsx`                 | `utils/addressDueDate.ts`   |
| Calendar             | `Jobs/Jobs.tsx`                                        | `routes/jobs.ts`            |
| Job details          | `JobDetails/JobDetails.tsx`                            | `db/jobs.ts`                |
| Job types            | `Jobs/Jobs.tsx`                                        | `routes/jobTypes.ts`        |
| Invoices             | `invoices/InvoicesList/InvoicesList.tsx`               | `routes/invoices.ts`        |
| Invoice preview      | `invoices/InvoicePreviewPage/InvoicePreviewPage.tsx`   | `db/invoices.ts`            |
| Invoice numbering    | Invoice generation flow                                | `utils/invoiceNumber.ts`    |
| Invoice settings     | `invoices/InvoiceSettingsPage/InvoiceSettingsPage.tsx` | `routes/settings.ts`        |
| Billing and payments | `Billing/UnpaidJobs.tsx`                               | `db/billing.ts`             |
| Customer notes       | Customer details flow                                  | `routes/notes.ts`           |
| Customer files       | Customer details flow                                  | `routes/files.ts`           |
| User administration  | `users/Users/Users.tsx`                                | Administrative API          |
| Profile              | `users/Profile/Profile.tsx`                            | Authentication integrations |

Authentication pages reside under `src/pages/authentication/`.

## 13. Shared Functionality and Reuse

Existing component references under `src/components/` include:

| Responsibility          | Representative implementation                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| Form wrapper and fields | `Form/Form.tsx`, `EmailInput/EmailInput.tsx`, `PasswordInput/PasswordInput.tsx`                  |
| Customer selection      | `CustomerSelector/CustomerSelector.tsx`                                                          |
| Address selection       | `AddressSelector/AddressSelector.tsx`                                                            |
| User selection          | `UserSelector/UserSelector.tsx`                                                                  |
| Customer forms          | `Customer/CustomerForm/CustomerForm.tsx`, `Customer/CustomerAddressForm/CustomerAddressForm.tsx` |
| Job forms and dialogs   | `JobForm/JobForm.tsx`, `CustomerJobModal/CustomerJobModal.tsx`                                   |
| Invoice forms           | `InvoiceForm/InvoiceForm.tsx`                                                                    |
| Job collections         | `JobTable/JobsTable.tsx`                                                                         |
| Calendar                | `JobCalendars/JobCalendars.tsx`                                                                  |
| Calendar legend         | `JobCalendarColorLegend/JobCalendarColorLegend.tsx`                                              |
| Performance             | `UserPerformance/UserPerformanceSummary/UserPerformanceSummary.tsx`                              |

Additional domain references include:

- `src/helpers/customer.ts` — `customerToFormValues`.
- `src/helpers/job.ts` — `transformToFormValues`.
- `src/utils/cleaningDue.ts` — `getCleaningDueInfo`.
- `src/utils/userJobPerformance.ts` — `getJobPerformance`.
- `src/components/JobCalendars/JobCalendar.utils.ts` — calendar parsing and view validation.

`src/context/CustomersContext.ts` and `src/hooks/Customers/useCustomers.ts`
expose different functionality under the name `useCustomers`.

Shared test support includes `src/factories/`, `cypress/fixtures/`,
`cypress/support/api/`, `cypress/support/ui/`, `cypress/support/TestProviders.tsx`,
`cypress/support/mount.tsx` and `backend/functions/api/src/testing.ts`.

## 14. Architectural Constraints and Known Limitations

- Transport selection and alternative infrastructure implementations can produce
  different request, response and filtering behaviour.
- Customer retrieval by slug and by ID have different application-level access
  conditions in the TypeScript business API.
- General job retrieval filters non-administrator jobs by caller assignment.
  Assignment enrichment is a separate operation and can be omitted from
  non-administrator responses.
- `JobsPage` supplies the selected calendar period. `JobCalendarColorLegend`
  derives users from represented assignments. `UserPerformanceSummary` calls
  `getJobPerformance` using a user subject and the retrieved jobs.
- `getJobPerformance` matches `assignedTo.sub` and calculates monetary values
  in integer pence. Missing assignment information affects this relationship.
- Individual job prices, payment information, invoice access and aggregate
  billing have different authorization contexts.
- `backend/functions/api/src/db/billing.ts` and calendar performance calculations
  use different representations and job classification rules.
- `src/services/files.ts` handles storage object operations. The customer files
  endpoint manages references. Object-level authorization is a separate boundary.
- SWR cache keys, pagination and mutation behaviour vary across domains.
- Declared resources and permissions do not establish effective deployed access.

## 15. Architecture Maintenance

This reference describes existing implementation relationships.

Changes to providers, routing, authentication, identity mapping, service
selection, API contracts, persistence or infrastructure can affect multiple
application areas and the accuracy of this document.

Related development documents are planned:

- `docs/development/coding-standards.md` — coding and implementation conventions.
- `docs/development/testing.md` — testing architecture and reusable test support.
- `docs/development/workflow.md` — development and verification workflow.

Historical audit findings, provisional security assessments and unresolved
business decisions remain separate from this architectural reference.
