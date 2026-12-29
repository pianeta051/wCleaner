# wCleaner — Development Agent Instructions

- Follow ~/.codex/AGENTS.md and preserve the project owner's control.
- Use codex-wcleaner for read-only analysis and codex-wcleaner-implement for authorized implementation.
- Technical write permissions do not constitute implementation approval.
- Respect the existing architecture, technology stack, API contracts and coding conventions.
- Search for reusable components, hooks, services, utilities, types and test infrastructure before creating new code.
- Keep changes small, focused and compatible with existing consumers.
- Preserve unrelated code, developer changes and existing test coverage.
- Extend existing test coverage consistently. Previously untested areas require a separate approved testing task.
- Identify the relevant legacy or current backend; do not assume equivalent behavior.
- Preserve authentication, authorization, identity boundaries and restricted-data isolation.
- Never access production, customer records or sensitive configuration.
- Keep analysis, proposals and reviews outside the repository in ~/Desktop/Projects/wCleaner-proposals/.
- Use analysis/, proposals/ and reviews/ with dated, versioned filenames. Never overwrite existing outputs.
- Use focused proposals instead of repeating complete files unnecessarily.
- Keep communication concise. Ask only essential questions and avoid routine approval loops.
- For now, write only Cypress tests.

## Development documentation

- Architecture: docs/development/architecture.md
- Coding conventions: docs/development/coding-standards.md
- Testing: docs/development/testing.md
- Workflow: docs/development/workflow.md
- Detailed project policy: docs/development/agent-policy.md
- Read only the relevant sections for the current task.

codex resume 01a2a3cd-0194-7ce1-a4d8-738a86396e68
