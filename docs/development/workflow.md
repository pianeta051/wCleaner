# wCleaner — Development Workflow

**Version:** 2.0

## 1. Purpose and Scope

This document describes the established development workflow for wCleaner, covering task investigation, implementation planning, proposal preparation, manual implementation, controlled implementation, verification and completion reporting.

It applies to feature development, bug fixes, authorised refactoring, testing changes, technical investigations and documentation.

The applicable global and project-specific `AGENTS.md` instructions govern permissions, responsibilities and approval boundaries. This document explains their practical application without granting additional permissions or authorising implementation.

## 2. Development Principles and Responsibilities

The project owner retains control over development, implementation decisions, architecture, business decisions and Git operations. Codex acts as a collaborative development assistant.

### Codex responsibilities

- Understand the requested objective and constraints.
- Inspect relevant repository files using read-only operations.
- Identify existing implementation patterns and dependencies.
- Assess reusable functionality and potential duplication.
- Evaluate compatibility, security and regression risks.
- Prepare implementation plans and reviewable proposals.
- Apply explicitly authorised changes in Controlled Implementation Mode.
- Review implemented changes and available validation evidence.
- Report limitations, unresolved questions and remaining issues.

### Project owner responsibilities

- Define requirements and approve the task scope.
- Review the plan with the implementation proposal.
- Review proposals and decide which changes to accept.
- Choose manual or controlled implementation.
- Explicitly authorise controlled implementation.
- Review and accept implemented changes.
- Authorise validation and perform it manually when required.
- Decide whether additional changes are required.
- Approve completion and perform Git operations that modify state.

### Communication

Communicate with the project owner in Spanish. Write source code, identifiers, code comments, technical documentation and implementation proposals in English.

Keep reports concise without reducing the depth of technical analysis. Avoid repeating previously established information.

Clearly distinguish observations, assumptions, recommendations, proposed changes, applied changes and verified results.

## 3. Documentation and Sources of Evidence

Consult the references relevant to the current request.

| Reference                               | Responsibility                              |
| --------------------------------------- | ------------------------------------------- |
| `~/.codex/AGENTS.md`                    | Global development instructions             |
| `AGENTS.md`                             | Project-specific rules and responsibilities |
| [Architecture](architecture.md)         | System structure and dependencies           |
| [Coding Standards](coding-standards.md) | Implementation conventions                  |
| [Testing](testing.md)                   | Testing infrastructure and validation       |
| Current source and configuration        | Existing implementation                     |
| Existing tests                          | Implemented behavioural assertions          |
| Available execution results             | Observed validation outcomes                |

The current request establishes the intended objective and approved scope. Current repository source and configuration establish implementation details and existing technical contracts.

Historical analysis provides supporting evidence when relevant. Confirm implementation details against current source where necessary.

Report discrepancies between documentation and implementation, and request guidance before making dependent decisions.

If documentation conflicts with applicable operating instructions, stop, remain read-only and request clarification.

## 4. Development Lifecycle

The established workflow contains six stages.

| Stage             | Expected outcome                                                       |
| ----------------- | ---------------------------------------------------------------------- |
| 1. Understanding  | Relevant implementation and requirements understood                    |
| 2. Planning       | Implementation plan included in the proposal                           |
| 3. Proposal       | Complete proposal delivered for human review                           |
| 4. Implementation | Approved changes applied manually or through controlled implementation |
| 5. Verification   | Implemented changes and available results reviewed                     |
| 6. Completion     | Findings, outcomes and remaining issues reported                       |

### Stage transitions

- Understanding provides the evidence required for planning.
- For implementation requests, include the plan in the proposal without an intermediate approval. Respect requests limited to analysis, planning or review.
- Proposal delivery ends with a request for human review.
- The project owner decides whether to accept the proposal and which implementation approach to use.
- Controlled implementation requires explicit implementation authorisation.
- Implementation ends with a review of the applied changes.
- After controlled implementation, proceed to included verification if the diff matches the approved scope.
- Completion records the outcome and ends the current task.

Approval covers only the activities explicitly included in the current decision.

### Operating modes

| Mode                           | Designated launcher        | Technical sandbox | Purpose                                             |
| ------------------------------ | -------------------------- | ----------------- | --------------------------------------------------- |
| Analysis Mode                  | `codex-wcleaner`           | `read-only`       | Investigation, planning, proposals and reviews      |
| Controlled Implementation Mode | `codex-wcleaner-implement` | `workspace-write` | Explicitly authorised implementation and validation |

Analysis Mode is the default.

Both modes remain subject to the global and project-specific instructions.

Controlled Implementation Mode provides technical write capabilities but does not automatically authorise any repository modification.

Workspace write permissions do not enforce proposal-specific file boundaries. Those boundaries must be respected through explicit authorisation, targeted operations and change review.

Confirm the intended operating mode before implementation. Do not infer the operating mode solely from the requested task.

If the operating mode, permissions or authorisation cannot be established, remain read-only.

## 5. Task Understanding and Scope Definition

### Establish the objective

Identify:

- The requested feature, correction or investigation.
- Current behaviour, where established, and expected behaviour.
- Affected application areas.
- Explicit restrictions and exclusions.
- Relevant acceptance criteria.
- Missing information affecting the proposed solution.

Distinguish explicit requirements from assumptions and optional improvements. Request clarification when an essential requirement is unclear.

### Control the scope

Keep investigations, proposals and implementation within the authorised task. Avoid unrelated refactoring, dependency changes, formatting updates, renaming or architectural changes.

Explain additional dependencies and obtain approval before expanding the scope. Report unrelated findings separately without including their solutions in the current proposal unless approved.

Implementation authorisation applies only to the approved proposal, revision, files and change boundaries.

### Understanding outcome

Summarise the observed implementation, requirements, constraints, dependencies and unresolved questions. Implementation code belongs to the proposal stage.

## 6. Read-Only Repository Inspection

Repository inspection remains read-only in both operating modes.

In Analysis Mode, the entire wCleaner repository must remain read-only, including source code, tests, infrastructure, configuration, package manifests, lock files, documentation and generated files.

Controlled Implementation Mode permits repository modifications only during explicitly authorised implementation or validation activities.

### Inspection sequence

1. Read applicable instructions and relevant documentation.
2. Identify affected directories and entry points.
3. Inspect the current implementation.
4. Follow relevant imports, callers and consumers.
5. Review shared types, services and contracts.
6. Inspect comparable implementations and reusable functionality.
7. Review relevant tests, helpers and fixtures.
8. Identify uninspected areas and evidence limitations.

Use targeted inspection for focused tasks. A complete repository audit requires an explicit request.

### Read-only commands

Examples of permitted inspection commands include:

- `pwd`, `ls` and `find`.
- `rg`, `cat` and `sed -n`.
- `git --no-optional-locks status`.
- `git diff`, `git log` and `git show`.

Use inspection commands exclusively for their read-only behaviour. Exclude installed dependencies, generated output, unrelated binary files and sensitive configuration from routine inspection.

Do not create temporary repository files or generate reports inside the repository during inspection.

Never bypass sandbox restrictions or request broader permissions as a workaround.

## 7. Dependency and Impact Analysis

Assess relationships relevant to the proposed change using [Architecture](architecture.md) as a reference for application boundaries and dependency paths.

| Affected area      | Relationships to inspect                                 |
| ------------------ | -------------------------------------------------------- |
| React component    | Properties, consumers, callbacks and rendering           |
| Page               | Routing, orchestration, permissions and child components |
| Hook               | Service calls, SWR keys, mutations and consumers         |
| Context            | Providers, initial state and consuming components        |
| Form               | Initial values, validation, conversions and submission   |
| Service            | HTTP transport, request contracts and response handling  |
| Shared type        | Imports, transformations, fixtures and consumers         |
| Backend endpoint   | Middleware, authorization, validation and persistence    |
| Database operation | Keys, queries, mappers and related entities              |
| Authentication     | Identity representations, groups and access checks       |
| Testing helper     | Existing suites, configuration and isolation             |

### Cross-layer changes

Trace affected behaviour across application layers. For example, an API response change may affect:

- Backend response construction.
- Frontend service validation.
- Shared or local TypeScript definitions.
- SWR retrieval and cached representations.
- Components consuming the returned values.
- Existing fixtures, API mocks and assertions.

Identify changes to public interfaces and consumer contracts. Explain the impact before proposing changes to shared behaviour.

When multiple backend or authentication implementations exist, identify which implementations are relevant to the task.

Do not assume equivalent behaviour, API contracts, test coverage or deployment status across alternative implementations.

## 8. Reuse and Duplication Assessment

Search existing implementations before introducing additional functionality.

| Requirement                     | Existing reference   |
| ------------------------------- | -------------------- |
| Components and forms            | `src/components/`    |
| Domain hooks                    | `src/hooks/`         |
| Context definitions             | `src/context/`       |
| Services and HTTP communication | `src/services/`      |
| Shared domain types             | `src/types/types.ts` |
| Backend functionality           | `backend/functions/` |
| Test data factories             | `src/factories/`     |
| Reusable test data              | `cypress/fixtures/`  |
| API mocks and UI helpers        | `cypress/support/`   |

Consult [Coding Standards](coding-standards.md) and [Testing](testing.md) for existing reuse conventions.

When an existing implementation requires modification, explain:

1. Why it cannot be reused without changes.
2. Which consumers may be affected.
3. Whether the change is backward compatible.
4. Which tests are required.

Preserve established responsibilities and avoid unnecessary abstractions.

## 9. Implementation Planning

Prepare a plan after establishing the relevant implementation and scope.

### Plan contents

Include the applicable information:

- Objective and requested behaviour.
- Approved scope and non-goals.
- Current implementation.
- Relevant inspected files and functions.
- Existing reusable functionality.
- Proposed changes and affected files.
- Dependencies and compatibility implications.
- Security and regression risks.
- Required tests and validation approach.
- Recommended implementation order.
- Assumptions and unresolved questions.
- Acceptance criteria.

Divide larger tasks into small, independently reviewable phases with clear boundaries. Identify the phase currently being considered for approval.

Keep the plan focused on the information required for the project owner to make an informed decision.

### Planning boundary

For implementation requests, include the plan in the proposal without an intermediate approval. Respect requests limited to analysis, planning or review.

## 10. Approval and Decision Boundaries

Follow section 18 of the project AGENTS.md. Include the proposal revision, task, phase, exact files, change boundaries, validation commands, expected artifacts and writable paths in the decision presented to the owner.

One explicit decision to approve and implement the identified revision covers those changes, diff review, included validation and reporting. Respect exclusions. Acceptance alone leaves application to the owner. Analysis Mode remains read-only.

Confirm the exact proposal and authorisation are available in the current session. Do not reuse approval for another revision, phase or task. Obtain separate approval for dependency or architectural changes. Additional checks require explicit authorisation. Automatic fixes remain prohibited. All operating mode, sandbox and safety restrictions remain in force.

### Decisions requiring owner involvement

Obtain guidance before introducing new dependencies, architectural patterns, permission models or changes to existing public interfaces.

When implementation conventions conflict and comparable references do not resolve the issue, explain the alternatives and request guidance.

## 11. Implementation Proposal Preparation

Prepare a complete proposal for the requested scope. Follow existing implementation patterns and preserve unrelated behaviour.

### Required proposal contents

1. Title.
2. Status: Pending human review.
3. Objective.
4. Approved scope.
5. Non-goals.
6. Current implementation.
7. Repository files inspected.
8. Existing code reused.
9. Proposed solution.
10. Files affected.
11. Complete proposed code or clearly bounded replacement units.
12. Explanation of changes.
13. Security and compatibility considerations.
14. Tests and validation commands.
15. Assumptions and unresolved questions.
16. Acceptance criteria.

### Complete-code delivery

For each affected file:

- Identify the exact project-relative destination path.
- Specify whether the proposal creates a file, replaces a file or replaces a clearly bounded code unit.
- Provide complete, copy-and-paste-ready code.
- Preserve functionality outside the approved changes.
- Avoid placeholders, omitted implementations and abbreviated unchanged sections.

Provide complete contents for new files.

Prefer complete file contents for small existing files.

For changes confined to part of a large file, complete replacement units with exact boundaries may be provided directly.

Identify the exact replacement boundaries using relevant identifiers and source references.

Ask the project owner before switching to a patch-based proposal.

Do not silently omit existing functionality.

### Delivery locations

Deliver proposals through the conversation or an explicitly authorised external output mechanism.

The designated external directory is `~/Desktop/Projects/wCleaner-proposals/`.

| Directory    | Responsibility                                 |
| ------------ | ---------------------------------------------- |
| `analysis/`  | Repository audits and technical investigations |
| `proposals/` | Implementation proposals                       |
| `reviews/`   | Code reviews and verification reports          |

The designated location does not grant filesystem write permissions. Do not create directories or write files directly.

When no authorised external output mechanism is available, return the complete Markdown content through the conversation.

### Naming and revisions

| Deliverable | Filename convention                  |
| ----------- | ------------------------------------ |
| Analysis    | `YYYY-MM-DD-topic-analysis-v01.md`   |
| Proposal    | `YYYY-MM-DD-task-name-v01.md`        |
| Review      | `YYYY-MM-DD-task-name-review-v01.md` |

Use a new revision for subsequent proposals or reviews. Never overwrite an existing output file.

After delivering the proposal, stop and wait for human review.

## 12. Manual and Controlled Implementation

The project owner reviews the proposed changes, decides whether to accept, reject or request revisions, and selects the implementation approach.

### 12.1. Manual implementation

The project owner manually applies the approved changes.

Codex remains read-only and must not:

- Create, modify, delete, rename or move repository files.
- Apply patches or overwrite existing implementations.
- Modify configuration or dependencies.
- Execute automatic fixes.
- Assume that proposed changes have been applied.

Proposal approval and implementation confirmation are separate events. Implementation may be partial or differ from the original proposal.

Establish the resulting implementation through owner confirmation or authorised read-only inspection before describing it as applied.

### 12.2. Controlled implementation

Controlled implementation allows Codex to apply explicitly authorised changes within the available technical permissions.

The designated launcher is `codex-wcleaner-implement`.

The launcher alone does not authorise implementation.

#### Before implementation

- Confirm the intended operating mode and available technical permissions.
- Confirm the approved proposal and revision.
- Confirm explicit implementation authorisation.
- Confirm the authorised files and exact change boundaries.
- Inspect the current source code.
- Inspect relevant Git status and diffs.
- Identify existing staged, unstaged and untracked changes.
- Establish the baseline required to distinguish existing changes from newly applied changes.
- Stop if conflicts, unexpected changes or scope discrepancies are detected.

#### During implementation

- Modify only explicitly authorised files.
- Apply only the approved changes.
- Prefer targeted edits over unnecessary file replacement.
- Preserve unrelated code and existing owner changes.
- Do not introduce additional improvements.
- Do not modify agent instructions or development permission settings.
- Do not modify development documentation as an incidental part of an application task.
- Stop if additional files or changes become necessary.
- Stop if the current implementation differs materially from the approved proposal.

Do not attempt to circumvent technical permission restrictions.

#### After implementation

- Inspect the resulting source code.
- Review the relevant Git status and diffs.
- Compare the resulting changes with the approved proposal and established baseline.
- Inspect relevant new files separately.
- Verify that unrelated code remains unchanged.
- Identify unexpected changes or deviations.
- Report all modified files and applied changes.
- Identify pending validation activities.

If unexpected changes are detected, stop and report them. Do not automatically revert or overwrite changes.

Proceed to included checks and completion reporting. Do not apply further changes.

### 12.3. Implementation report

Report:

- Approved proposal and revision.
- Authorised scope.
- Files actually modified.
- Changes actually applied.
- Git diff review results.
- Deviations or unexpected modifications.
- Validation performed or still pending.
- Remaining risks and limitations.

Keep the report concise.

An implementation report does not authorise further changes.

## 13. Testing and Validation

Leave previously untested areas to separate owner-directed testing tasks under section 10.8 of the project AGENTS.md.

Select validation activities according to affected behaviour and available testing infrastructure. Consult [Testing](testing.md) for established commands, reusable helpers, execution boundaries and known limitations.

| Change           | Relevant validation areas                             |
| ---------------- | ----------------------------------------------------- |
| React component  | Rendering, interactions and callbacks                 |
| Form             | Initialisation, validation, submission and errors     |
| Hook             | Consumer behaviour, retrieval and cache relationships |
| HTTP service     | Request construction and response handling            |
| Backend endpoint | Business behaviour, permissions and persistence       |
| Shared helper    | Existing consumers and regression scenarios           |
| Documentation    | Accuracy, structure and reference consistency         |

### Validation responsibilities

Codex identifies relevant validation commands and explains their purpose.

The project owner decides which validation activities to authorise.

In Analysis Mode, provide commands for manual execution and review owner-provided results.

In Controlled Implementation Mode, execute only commands authorised under section 10 and permitted by the applicable instructions and technical permissions.

### Validation execution boundaries

Before executing a validation command, inspect the relevant command or script and consider:

- Potential file modifications.
- Generated output and caches.
- Screenshots and videos.
- External dependencies and network requirements.
- Authentication and security implications.
- Effects on existing repository changes.

Do not execute commands that may modify unauthorised files.

If validation requires additional generated artifacts or writable paths, explain the requirements and obtain approval before execution.

Do not execute automatic fixes, modify dependencies or bypass development safeguards.

Do not automatically repair failing tests, compilation errors or linting issues.

Do not assume that tests for one backend implementation validate another implementation.

### Evidence and results

Distinguish between:

- Existing tests and inspected assertions.
- Recommended validation commands.
- Authorised validation commands.
- Tests actually executed.
- Successful and failed results.
- Skipped or undiscovered tests.
- Pending validation activities.

Review available output before claiming that tests, compilation or linting succeeded. Distinguish pre-existing failures from regressions where evidence permits.

A configured or authorised validation command does not establish that it was executed.

## 14. Git Diff and Change Review

Git operations performed by Codex must remain read-only in both operating modes.

Review changes after manual implementation when requested by the project owner.

Inspect relevant Git status and diffs before and after controlled implementation.

### Inspection references

| Command                                  | Purpose                               |
| ---------------------------------------- | ------------------------------------- |
| `git --no-optional-locks status --short` | Identify repository changes           |
| `git diff`                               | Inspect unstaged tracked changes      |
| `git diff --cached`                      | Inspect staged changes                |
| `git diff --stat`                        | Summarise unstaged tracked changes    |
| `git diff --name-only`                   | Identify unstaged tracked filenames   |
| `git diff --check`                       | Identify whitespace errors in changes |
| `git show`                               | Inspect an existing revision          |
| `git log`                                | Inspect relevant history              |

New untracked files can appear in Git status without appearing in an ordinary `git diff`. Inspect their contents separately using read-only commands when relevant.

### Review procedure

- Establish the relevant baseline before controlled implementation.
- Compare the implementation with the approved proposal.
- Identify missing, partial or additional changes.
- Distinguish existing owner changes from newly applied changes.
- Check affected consumers, contracts and tests.
- Review security and compatibility implications.
- Identify potential regressions.
- Examine available validation results.
- Record unresolved issues and outstanding verification.

Existing staged, unstaged and untracked changes may belong to the owner or independent development work. Do not assume that every visible change belongs to the current task.

Never stage, commit, push, pull, merge, rebase, reset, restore, clean, stash or switch branches on behalf of the project owner.

Never discard changes, disable Husky or bypass pre-commit hooks.

## 15. Security and Compatibility Review

Review security boundaries whenever requested behaviour involves authentication, authorization, restricted data or financial information.

Check the applicable relationships between:

- Authenticated identity and application identifiers.
- Administrator and non-administrator access.
- Frontend presentation and backend permission checks.
- Customer, worker and assignment relationships.
- API contracts and returned data.
- Authentication state, account changes and role changes.
- Cache isolation and restricted data.
- Persistence operations and existing consumers.

Preserve established authentication and authorization mechanisms. Do not assume that usernames, email addresses, Cognito identifiers and application identifiers are interchangeable.

Avoid exposing credentials, tokens, private keys or sensitive configuration.

Never access production infrastructure, production data or customer records through the development workflow.

Never deploy changes.

Never weaken security controls to simplify implementation or make tests pass.

Report compatibility risks before proposing changes to shared interfaces, data representations or business behaviour.

Technical write permissions must not be interpreted as permission to access unrelated files or perform unrestricted repository operations.

## 16. Stop Conditions and Escalation

Stop at the applicable approval boundary or when an essential decision cannot be resolved within the authorised scope.

| Condition                                       | Required response                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| Essential requirement unclear                   | Request clarification                                                |
| Additional scope required                       | Explain the dependency and request approval                          |
| Plan completed                                  | Include the plan in the proposal for implementation requests         |
| Proposal delivered                              | Wait for human review                                                |
| Implementation authorisation missing            | Remain read-only                                                     |
| Operating mode or permissions uncertain         | Remain read-only and request clarification                           |
| Approved proposal unavailable                   | Request the exact approved proposal and revision                     |
| Current source differs materially from proposal | Stop and report the discrepancy                                      |
| Existing changes conflict with implementation   | Stop and request guidance                                            |
| Additional file modification required           | Request explicit authorisation                                       |
| Unexpected modification detected                | Stop and report without automatically reverting                      |
| Implementation completed                        | Review the diff and proceed to authorised verification and reporting |
| Implementation unconfirmed                      | Avoid claiming that changes were applied                             |
| Conflicting instructions                        | Report the conflict and request guidance                             |
| Documentation discrepancy                       | Explain the relevant evidence                                        |
| Unresolved convention                           | Present available options to the owner                               |
| Write operation required in Analysis Mode       | Preserve the read-only boundary                                      |
| Restricted operation requested                  | Explain the applicable limitation                                    |
| Validation authorisation missing                | Do not execute validation                                            |
| Unrelated defect discovered                     | Report it separately                                                 |
| Validation failure                              | Report the result and available evidence                             |
| Further correction required                     | Request a separate approved proposal                                 |
| Current task completed                          | Wait for further instructions                                        |

Do not request broader filesystem permissions as a workaround or bypass restrictions through scripts, alternative tools, subprocesses or delegated agents.

Identify specific verification limitations and distinguish them from independently verified findings.

Do not automatically repair issues discovered during review.

## 17. Completion Reporting and Unresolved Issues

Prepare a completion summary appropriate to the requested task, including applicable information:

- Objective and completed scope.
- Approved proposal and revision.
- Files inspected and files affected.
- Existing functionality reused.
- Proposed, manually implemented or controlled implementation changes.
- Consistency with the approved proposal.
- Git diff review results.
- Validation activities and observed results.
- Remaining verification steps.
- Known limitations and regression risks.
- Unresolved issues and decisions.

Support technical findings with relevant file paths, identifiers and line references where available.

Clearly identify whether the deliverable is an analysis, a proposal, an applied implementation, a reviewed implementation or a verified result.

Implementation confirmation does not establish successful validation.

The project owner decides whether further work is necessary and approves completion.

Stop after reporting the outcome. Do not automatically begin another task or development phase.

## 18. Practical Development Checklist

### Before planning

- [ ] Confirm the objective, constraints and authorised scope.
- [ ] Read applicable instructions and development references.
- [ ] Inspect relevant source files, contracts and consumers.
- [ ] Identify existing implementation patterns.
- [ ] Search for reusable functionality and test infrastructure.
- [ ] Identify security, compatibility and regression risks.
- [ ] Record missing information and unresolved questions.

### Before preparing a proposal

- [ ] Present the implementation plan.
- [ ] Check the plan against the requested scope.
- [ ] Confirm affected files and implementation dependencies.
- [ ] Identify required tests and validation activities.

### Before delivering a proposal

- [ ] Provide exact destination paths and complete code or clearly bounded replacement units.
- [ ] Preserve established conventions and unrelated functionality.
- [ ] Explain changes, assumptions and limitations.
- [ ] Include security considerations and acceptance criteria.
- [ ] Identify the proposal as pending human review.
- [ ] Stop and wait for the project owner's decision.

### Before controlled implementation

- [ ] Confirm Controlled Implementation Mode and technical write permissions.
- [ ] Confirm the approved proposal and revision.
- [ ] Obtain explicit implementation authorisation.
- [ ] Confirm authorised files and exact change boundaries.
- [ ] Inspect current source code and relevant Git status and diffs.
- [ ] Establish the relevant baseline and identify existing owner changes.
- [ ] Resolve conflicts and discrepancies before writing.

### After controlled implementation

- [ ] Inspect the resulting source code.
- [ ] Review relevant Git status and diffs.
- [ ] Compare actual changes with the approved proposal and baseline.
- [ ] Confirm that only authorised changes were applied.
- [ ] Report deviations, unexpected changes and pending validation.
- [ ] Proceed to included checks if the diff matches the approved scope.

### During verification

- [ ] Confirm implementation and the requested review scope.
- [ ] Confirm each command and its outputs are covered by the implementation decision or separate authorisation.
- [ ] Inspect validation commands and their potential side effects.
- [ ] Inspect relevant Git differences and new files.
- [ ] Compare actual changes with the approved proposal.
- [ ] Preserve independent owner changes.
- [ ] Review available test and validation results.
- [ ] Identify regressions and outstanding verification.
- [ ] Report failures without automatically modifying code.

### Before completion

- [ ] Distinguish proposed, implemented and verified work.
- [ ] Summarise completed activities and affected files.
- [ ] Report remaining risks and unresolved issues.
- [ ] Preserve the project owner's decision-making authority.
- [ ] Stop and wait for further instructions.
