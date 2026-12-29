# wCleaner — Coding Standards

## 1. Purpose and Scope

This document describes the coding conventions and implementation patterns currently observed in wCleaner.

It provides a practical reference for developers and future Codex sessions preparing changes to the existing frontend and backend applications.

The following classifications distinguish the strength of available evidence:

| Classification         | Meaning                                                    |
| ---------------------- | ---------------------------------------------------------- |
| Configured rule        | Explicitly defined in project configuration                |
| Established convention | Consistently observed in comparable implementations        |
| Predominant pattern    | Common implementation with known exceptions                |
| Observed variation     | Multiple implementations coexist                           |
| Uncertain              | Available evidence does not establish a general convention |

Current repository source and configuration remain authoritative.

See [Architecture](architecture.md) for application structure, system boundaries, data flows and architectural responsibilities.

## 2. General Coding Principles

Existing implementations provide the primary reference for new code.

Before preparing a change:

- Inspect the closest comparable implementation.
- Follow its declaration, naming and organisation patterns.
- Search for existing functionality before introducing new functionality.
- Preserve existing contracts and unrelated behaviour.
- Keep responsibilities within their established application layers.
- Limit changes to the approved scope.
- Reuse existing components, hooks, services, types and utilities where appropriate.

### Formatting and tooling

The predominant formatting observed in TypeScript and TSX files includes:

- Two-space indentation.
- Double-quoted strings.
- Semicolons.
- Multiline declarations and expressions where appropriate.

Relevant configuration files include:

- `eslint.config.js`
- `.prettierrc.json`
- `.lintstagedrc.json`

The root Prettier configuration contains no explicit option overrides. Observed formatting must therefore be distinguished from explicitly configured requirements.

## 3. TypeScript Conventions

### Compiler configuration

**Configured rule:** Both `tsconfig.json` and `backend/functions/tsconfig.json` enable strict TypeScript checking.

The frontend and backend configurations have different compilation targets and module resolution settings.

Use the configuration applicable to the affected application.

### Type declarations

**Predominant pattern:** Application models and component properties commonly use type aliases.

Representative examples include:

- `Job` and `JobFilters`.
- `JobStatus` and `CleaningFrequencyUnit`.
- `JobFormValues` and `JobFormProps`.
- `AuthContextData`.

Literal unions represent constrained values and domain states.

Interfaces also appear in selected contracts and type augmentation. Preserve the declaration style appropriate to the existing implementation.

### Optional and nullable values

Optional properties, `undefined` and `null` coexist.

Their meaning depends on the relevant contract.

For example, Jobs pagination uses an optional `nextToken`, while its SWR key function can return `null` to disable retrieval.

### Runtime type checking

Some services accept unknown values and narrow them using type guards.

Examples include:

- `isJob` in `src/services/jobs.ts`.
- `isErrorCode` in `src/services/error.ts`.

A TypeScript declaration alone does not establish runtime response validity.

### Observed variations

- Explicit and inferred return types coexist.
- Ordinary imports, `import type` and inline type modifiers coexist.
- Explicit generic parameters and inferred types are both used.

Follow the surrounding implementation when these approaches differ.

## 4. React Component Conventions

### Component declarations

**Predominant pattern:** Named, exported arrow components using `FC`.

`src/components/JobForm/JobForm.tsx` provides a representative declaration:

```tsx
export const JobForm: FC<JobFormProps> = (
  {
    // Component properties
  }
) => {
  // Component implementation
};
```

Component-specific properties commonly use a named type ending in `Props`. Component parameters are frequently destructured.

**Observed variation:** Some components type their parameters directly.

For example, `src/components/Billing/PaidJobsCard.tsx` uses:

```tsx
export const PaidJobsCard = ({ start, end }: PaidJobsCardProps) => {
  // Component implementation
};
```

Both declaration patterns exist. Do not introduce a repository-wide standardisation based on either example.

### Component composition

Pages commonly coordinate feature state, data retrieval and interactions between child components.

Components receive values and callbacks through typed properties.

Existing implementations use both early returns and conditional JSX for loading, error, empty and content states.

### Local state and event handlers

Local state commonly follows the value and setter naming pattern.

Event handler names vary between implementations. Examples include `searchHandler`, `changeHandler` and `handleSave`.

Inline callbacks are also present.

### Styling

Material UI is widely used for component composition and responsive layouts.

Existing styling approaches include:

- Material UI styled components.
- Material UI `sx` properties.
- `styled-components`.
- Direct CSS properties.

Dialog and modal workflows use both `Dialog` and `Modal`.

Inspect the corresponding feature before selecting a styling approach.

## 5. Hooks and Context

### Custom hooks

**Established convention:** Custom hook names use the `use` prefix.

Hooks are commonly grouped by domain under `src/hooks/`.

Representative implementations:

- `src/hooks/Jobs/useJobs.ts`
- `src/hooks/Jobs/useEditJob.ts`
- `src/hooks/Invoices/useInvoicesInfinite.ts`
- `src/hooks/utils/useTimeoutFn.ts`

Domain hooks frequently return objects containing named values, operation callbacks and request state.

Utility hooks may return tuples.

For example, `useTimeoutFn` returns:

```ts
return [isReady, clear, set];
```

Hook filenames and exported names do not always match. `src/hooks/Jobs/useEditJob.ts` exports `useCustomerEditJob`.

### Context

`src/context/AuthContext.ts` demonstrates a typed context and consumer hook:

```ts
export const useAuth = () => useContext(AuthContext);
```

Context definitions, provider behaviour and consumer hooks have related responsibilities.

Inspect their consumers before changing a context contract.

Effects may include asynchronous initialisation and cleanup functions, depending on the lifecycle being managed.

## 6. State Management and SWR

### State ownership

| Responsibility                      | Existing implementation                   |
| ----------------------------------- | ----------------------------------------- |
| Component interaction state         | React local state                         |
| Authentication and group membership | `AuthContext`                             |
| Remote resources                    | SWR                                       |
| Paginated collections               | `useSWRInfinite`                          |
| Remote mutations                    | `useSWRMutation` and direct service calls |
| Form state                          | Formik                                    |

### Retrieval and cache keys

Domain hooks commonly encapsulate SWR retrieval and service invocation.

Readonly tuple keys identify operations and their parameters. Conditional retrieval can use a `null` key.

In `src/hooks/Jobs/useJobs.ts`, `keyFunctionGenerator` returns:

```ts
return ["jobs", filters, order, previousPageData?.nextToken, paginate];
```

The corresponding fetcher consumes these values in the same order.

Key structure is specific to each resource.

### Pagination

Existing infinite collection hooks use continuation tokens.

`useJobs` stops requesting subsequent pages when the previous page contains no continuation token:

```ts
if (index > 0 && !previousPageData?.nextToken) {
  return null;
}
```

Hooks expose collection data, loading indicators and operation callbacks.

Pagination property names vary: `useJobs` exposes `moreToLoad`, while `useInvoicesInfinite` exposes `hasMore`.

### Mutation and revalidation

Existing implementations include:

- Bound `mutate`.
- Shared cache mutation.
- Serialised infinite keys.
- Parent-supplied refresh callbacks.

`useCustomerEditJob` uses `unstable_serialize` with a customer Jobs key generator to revalidate related collection data.

Inspect retrieval keys, mutation targets and dependent views together.

No single invalidation strategy applies to every resource.

## 7. Forms and Validation

**Established convention:** Domain forms commonly combine Formik, typed form values and Yup validation schemas.

Representative examples include `JobForm`, `CustomerForm` and `InvoiceForm`.

Typical implementation elements include:

- An exported form-value type.
- Component-specific properties.
- An `INITIAL_VALUES` constant.
- A `validationSchema` declaration.
- A typed `useFormik` call.
- Submission callbacks supplied through component properties.

`src/components/JobForm/JobForm.tsx` uses `JobFormValues` and selects initial form values from `defaultValues` or `INITIAL_VALUES`.

### Existing variations

Forms expose different initial-value properties, including `initialValues` and `defaultValues`.

Explicit form reinitialisation is selective.

Inspect existing create and edit workflows before changing initial values, reset behaviour or validation.

Domain-to-form conversion helpers exist for selected editing workflows.

Shared controls such as `Form` and `EmailInput` provide reusable presentation and interaction behaviour.

## 8. API Services and HTTP Communication

### Domain services

**Predominant pattern:** Services export named asynchronous functions grouped by domain.

Examples from `src/services/jobs.ts` include:

- `addJob`
- `editCustomerJob`
- `getCustomerJobs`
- `getJobs`
- `updateJobStatus`

Service functions use typed parameters and return contracts.

Some functions validate response structures before returning domain data.

### Shared HTTP communication

`src/services/apiFetch.ts` provides `createApiFetch` for shared HTTP request behaviour.

`src/services/dataApi.ts` exposes business API operations through:

- `get`
- `post`
- `put`
- `remove`

Administrative requests use a separate transport in `src/services/adminQueries.ts`.

File operations and authentication also have specialised implementations.

Inspect the existing transport for the affected operation before changing request construction, authentication or error handling.

## 9. Backend Functions and Middleware

The TypeScript backend applications are organised under `backend/functions/`.

Both business and administrative applications expose `createApp` factories with execution dependencies supplied to the application.

### Express composition

The business API registers domain routers through `backend/functions/api/src/app.ts`.

Domain routes are organised under:

`backend/functions/api/src/routes/`

The administrative API registers routes directly in:

`backend/functions/admin-queries/src/app.ts`

These applications use different route composition patterns.

### Request processing

Shared business API request helpers are defined in `backend/functions/api/src/http.ts`.

Representative functions include:

- `str` — string value extraction.
- `requireCaller` — authenticated caller information.
- `requireAdmin` — administrative access checks.

Middleware order and error propagation are part of request behaviour.

### Persistence

Business API persistence modules are grouped under:

`backend/functions/api/src/db/`

Existing implementations include:

- Explicit DynamoDB attribute conversion.
- Domain mappers.
- Shared key construction.
- Pagination helpers.

Relevant references include `db/keys.ts` and `db/paginate.ts`.

Inspect existing persistence helpers before introducing equivalent logic.

Alternative backend implementations may use different module systems and conventions. Confirm the applicable application before reusing code.

## 10. Data Models and Type Definitions

Shared frontend domain models are defined in `src/types/types.ts`.

Other types remain close to their implementation when their responsibility is specific to a component, form, hook or service.

| Type category            | Representative example |
| ------------------------ | ---------------------- |
| Domain model             | `Job`                  |
| Domain filters           | `JobFilters`           |
| Constrained domain state | `JobStatus`            |
| Form values              | `JobFormValues`        |
| Component properties     | `JobFormProps`         |
| Context data             | `AuthContextData`      |
| Utility hook result      | `UseTimeoutFnReturn`   |

Domain models, form values, HTTP payloads and persistence representations may have different structures.

Inspect existing conversions and consumers before changing a shared type.

Preserve the contract-specific meaning of optional properties, identifiers and nullable values.

## 11. Error Handling and Logging

### Frontend

`src/services/error.ts` provides shared error functionality, including:

- `ERROR_CODES` and `ErrorCode`.
- `isErrorCode`.
- `isErrorResponse`.
- `extractErrorCode`.

Domain hooks can transform request errors before exposing them to consumers.

For example, `useJobs` returns:

```ts
error: extractErrorCode(error);
```

Presentation components may render errors through existing components such as `ErrorMessage`.

### Backend

`backend/functions/api/src/errors.ts` defines `ApiError` and specialised classes including:

- `BadRequestError`
- `UnauthorizedError`
- `ForbiddenError`
- `NotFoundError`
- `ConflictError`

The business API error handler recognises `ApiError` instances and returns their status with an `{ error: err.message }` response.

Unexpected errors receive a generic internal server error response.

### Logging and variations

The business and administrative applications use `console.error` with different arguments.

Error codes, response objects and error classes coexist across layers.

**Uncertain:** A uniform application-wide logging convention has not been established.

Existing logging calls do not establish permission to expose sensitive request or authentication data.

## 12. Security and Authorization

Authentication state and group membership are available through the existing authentication infrastructure.

Frontend route guards and conditional rendering control navigation and presentation.

Backend handlers perform separate authorization checks.

In the business API:

- `requireCaller` reads `req.authData.userSub`.
- Administrator membership is derived from caller groups.
- `requireAdmin` builds on the authenticated caller check.

The administrative application has its own authorization middleware.

### Identity handling

Identity representations include:

- `sub`
- `userId`
- `username`
- `User.id`
- Assignment identifiers such as `assignedTo.sub`.

These identifiers are not guaranteed to be interchangeable.

Inspect the relevant authentication and domain contracts before comparing identities or determining access.

Preserve backend permission checks and existing access boundaries.

Keep credentials, authentication tokens and sensitive configuration values out of source examples, documentation and diagnostic output.

## 13. Reuse and Duplication Prevention

Search existing implementations before introducing new functionality.

| Requirement                    | Existing reference                         |
| ------------------------------ | ------------------------------------------ |
| Form composition               | `src/components/Form/Form.tsx`             |
| Email input                    | `src/components/EmailInput/EmailInput.tsx` |
| Authentication state           | `src/context/AuthContext.ts`               |
| Domain retrieval and mutations | `src/hooks/`                               |
| Domain operations              | `src/services/`                            |
| HTTP communication             | `src/services/apiFetch.ts`                 |
| Error interpretation           | `src/services/error.ts`                    |
| Shared domain models           | `src/types/types.ts`                       |
| Test data generation           | `src/factories/`                           |
| Reusable test data             | `cypress/fixtures/`                        |
| API mocks                      | `cypress/support/api/`                     |
| UI test helpers                | `cypress/support/ui/`                      |
| Backend request helpers        | `backend/functions/api/src/http.ts`        |

Reusable functionality has existing contracts and consumers.

Before modifying a shared implementation, inspect its callers, dependencies, existing tests and compatibility requirements.

Similar functionality can have different domain assumptions. Confirm these assumptions before sharing an implementation.

## 14. Naming and File Organization

| Element              | Observed convention         | Example           |
| -------------------- | --------------------------- | ----------------- |
| React component      | PascalCase                  | `JobForm`         |
| Component properties | Component name with `Props` | `JobFormProps`    |
| Form values          | Form name with `Values`     | `JobFormValues`   |
| Custom hook          | `use` prefix                | `useJobs`         |
| Service operation    | Verb-based camelCase        | `getJobs`         |
| Domain type          | PascalCase                  | `JobFilters`      |
| Form initial values  | Uppercase constant          | `INITIAL_VALUES`  |
| Component test       | Colocated `.cy.tsx`         | `UserForm.cy.tsx` |

Named exports are predominant in application code.

Default exports and combined export patterns also exist. `useTimeoutFn` is an example of a default-exported function.

Directory casing, singular and plural filenames, import organisation and handler naming vary between features.

Preserve existing file organisation and export contracts when extending a feature.

## 15. Code Documentation

Existing source comments include implementation explanations, temporary workarounds and references to external issues.

For example, `src/hooks/Jobs/useEditJob.ts` documents an SWR workaround beside the affected cache operation.

Historical comments include both English and Spanish.

Current project instructions require new source comments, identifiers, technical documentation and proposals to be written in English.

A mandatory project-wide JSDoc format has not been established.

## 16. Practical Implementation Checklist

Before submitting a code proposal, verify the applicable items.

- [ ] Inspect the closest comparable implementation.
- [ ] Confirm the affected application and directory conventions.
- [ ] Search existing components, hooks, services and utilities.
- [ ] Reuse existing domain types and contracts where applicable.
- [ ] Match local declaration, import and export patterns.
- [ ] Preserve optional and nullable value semantics.
- [ ] Confirm component properties and callback responsibilities.
- [ ] Check state ownership and existing context consumers.
- [ ] Review SWR keys, pagination and mutation dependencies.
- [ ] Preserve form initialisation, validation and submission behaviour.
- [ ] Check HTTP request and response contracts.
- [ ] Review affected backend handlers and persistence helpers.
- [ ] Verify authentication, authorization and identity assumptions.
- [ ] Preserve relevant error handling and loading states.
- [ ] Check compatibility with existing consumers.
- [ ] Inspect existing tests and reusable testing infrastructure.
- [ ] Identify required regression coverage.
- [ ] Keep changes within the approved scope.
- [ ] Distinguish proposed changes from verified implementation results.
