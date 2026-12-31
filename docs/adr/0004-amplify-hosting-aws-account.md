# 4. Amplify Gen 2 hosting in Code Platoon AWS account

Date: 2025-12-31

> **Partially superseded** by [ADR 0006](./0006-gen3-amplify-hosting-cdk-backend.md): hosting is Amplify **Gen3** static; backend is **CDK**, not Gen2 `ampx`.

## Status

Accepted (Gen2 backend retired; see ADR 0006)

## Context

The portal was hosted on GitHub Pages. Leadership wants production hosting in Code Platoon’s AWS account (`388691194728`, `us-east-1`) with staff authentication, aligning with the AWS Certification Study Helper (Amplify Gen 2 + IAM Identity Center SAML) without sharing that app’s Cognito or Amplify resources.

## Decision

- Deploy the **Vite portal** and **Amplify Gen 2 backend** (Cognito auth + HTTP API + Lambda) via **Amplify Hosting** connected to this GitHub repository.
- Use **`amplify.yml`** at the repo root with `appRoot: .`, frontend build of `apps/portal`, and `npx ampx pipeline-deploy` for the backend.
- **Staff gate:** Cognito user pool authorizer on `POST /codebuddy/advise` (no anonymous invoke).
- **Secrets:** `XAI_API_KEY` in Amplify secrets; `SYNCFUSION_LICENSE_KEY` as Amplify **environment variable** mapped to `VITE_SYNCFUSION_LICENSE_KEY` at build time.
- **GitHub Pages:** workflow retained as **manual `workflow_dispatch` only** so AWS is primary; see [hosting-github-pages.md](../hosting-github-pages.md).

## Consequences

- Steve deploys with AWS CLI profile `codeplatoon` and Amplify Console steps ([hosting-aws-amplify.md](../hosting-aws-amplify.md)).
- SAML federation is configured in the Amplify/Cognito console to mirror the Study Helper pattern when ready; email/password remains available for sandbox staff.
- `amplify_outputs.json` is committed with placeholders for CI; production values come from `ampx pipeline-deploy`.