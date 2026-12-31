# Staff portal (`apps/portal`)

Vite + React + TypeScript shell with a Syncfusion Kanban board over example tickets.

## Environment

Copy `.env.example` to `.env` and set `VITE_SYNCFUSION_LICENSE_KEY` (Community license while personal; never commit).

## Scripts

```bash
npm run dev          # from this package or npm run dev:portal from repo root
npm run test
npm run build
```

## Ticket data

`src/tickets/dataSource.ts` defines `TicketsDataSource`. M1 uses `SampleTicketsDataSource`. A future `GitHubTicketsDataSource` will call GitHub Issues/Projects APIs — see [docs/getting-started-github-project.md](../../docs/getting-started-github-project.md) and [docs/vision.md](../../docs/vision.md).

## CodeBuddy + staff auth

- **Ask CodeBuddy** on the ticket detail panel calls the CDK HTTP API (`packages/codebuddy` client) with a Cognito JWT.
- Staff sign-in UI is `features/staff-auth/` (Syncfusion Essential UI Kit Tailwind blocks + Cognito). Configure `VITE_COGNITO_*` and `VITE_CODEBUDDY_API_URL` (see [docs/hosting-aws-amplify.md](../../docs/hosting-aws-amplify.md)). Production hosting is Amplify Gen3 only (`base: /` in Vite).