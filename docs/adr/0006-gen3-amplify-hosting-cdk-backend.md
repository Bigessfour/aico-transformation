# ADR 0006: Amplify Gen3 hosting + CDK backend

## Status

Accepted

## Context

Steve deployed the portal with the **Amplify Gen3 CLI** (`aws amplifygen3`), not Amplify Gen2 Hosting. Gen3 provides static hosting only — it cannot deploy the Gen2 Cognito/Lambda/API stack from [ADR 0004](./0004-amplify-hosting-aws-account.md). The Gen2 `amplify/` backend and `amplify.yml` pipeline were never used in production; the portal showed disabled staff sign-in because it depended on `amplify_outputs.json` placeholders.

## Decision

1. **Hosting:** Keep the Gen3 app `aico-transformation` in account `388691194728` / `us-east-1`, configured via root `amplify.jsonc`.
2. **Backend:** Deploy staff Cognito + CodeBuddy HTTP API as a **standalone AWS CDK stack** under `infra/cdk/`, with Lambda source in `infra/lambda/codebuddy-advise/` (reuses `packages/codebuddy`).
3. **Portal config:** Build-time `VITE_*` variables (`VITE_COGNITO_USER_POOL_ID`, `VITE_COGNITO_CLIENT_ID`, `VITE_CODEBUDDY_API_URL`, `VITE_AWS_REGION`) instead of `amplify_outputs.json`.
4. **CodeBuddy LLM:** Amazon Bedrock Grok via Lambda IAM (see [ADR 0007](./0007-codebuddy-bedrock-grok.md)); no xAI API key in the stack.
5. **Retire:** Remove Gen2 `amplify/`, `amplify.yml`, and committed `amplify_outputs.json`.
6. **Repository:** GitHub **`codeplatoon-devops/aico-transformation`** (transferred from `Bigessfour/aico-transformation`). **GitHub Pages** deploy workflow and `VITE_BASE_PATH` project-site paths removed — Amplify Gen3 is the only portal host.

## Portal staff UI

Staff sign-in screens live in `features/staff-auth/`, built from Syncfusion **Essential UI Kit for React** authentication blocks (Tailwind variant, v36-aligned `@syncfusion/ej2-*` packages). See `features/staff-auth/README.md` for block paths and license split (free block markup vs licensed components).

## Consequences

- Two deploy flows: `cdk deploy` for API/auth, `aws amplifygen3 deploy` for the static app.
- After CDK deploy, Steve sets Amplify Gen3 env vars from stack outputs.
- CI runs `cdk synth` (no AWS credentials required for synth).
- SAML for staff can be added later on the same Cognito user pool without changing the portal env contract.

## Supersedes

- The **backend hosting** portions of ADR 0004 (Gen2 `ampx pipeline-deploy`). Amplify in that ADR now means **Gen3 static hosting** only.