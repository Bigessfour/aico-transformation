# CodeBuddy integration package

This folder will host the integration layer between **Julius Bautista’s CodeBuddy harness** (maintained in a separate private repository) and this transformation monorepo.

## Planned responsibilities (M2)

- Create, update, and link GitHub Issues after a human confirms in the portal or chat.
- Expose a small ticket API the portal Kanban can call (replacing sample data).
- Mirror Project fields (`Status`, `Due`, `Priority`) when writing to GitHub.

## Today

No harness code is vendored here. The portal uses `SampleTicketsDataSource` with fictional data. Do not commit harness secrets or student data.

## Connecting the harness

When the harness repository is available:

1. Add it as a git submodule, npm workspace dependency, or HTTP integration — record the choice in `docs/adr/`.
2. Implement client calls in `packages/codebuddy/src/` and wire the portal `TicketsDataSource` to prefer harness endpoints.
3. Keep **GitHub Issues + Project** as the system of record per [ADR 0002](../../docs/adr/0002-github-issues-source-of-truth.md).