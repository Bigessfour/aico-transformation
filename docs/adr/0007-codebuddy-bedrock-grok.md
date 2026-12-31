# ADR 0007: CodeBuddy via Amazon Bedrock (xAI Grok)

## Status

Accepted (updated for Julius harness integration)

## Context

Code Platoon account `388691194728` / `us-east-1` offers xAI Grok through **Amazon Bedrock** inference profiles (`us.xai.grok-4.7`, `global.xai.grok-4.7`, `us.xai.grok-4.6`, `global.xai.grok-4.6`). Direct xAI API keys in SSM are unnecessary operational risk.

Staff portal chat uses Syncfusion **AI AssistView** and **Inline AI Assist** against the same HTTP API.

## Decision

- **`codebuddy-advise` Lambda** (Python 3.12) runs **Julius’s CodeBuddy harness** (vendored from [AICO-Codebuddy](https://github.com/codeplatoon-devops/AICO-Codebuddy) at the pin in `packages/codebuddy/harness/PINNED_COMMIT`) with workspace profile `packages/codebuddy/workspace/`.
- Model traffic uses harness provider **`bedrock`** → **`bedrock-runtime` Converse** (default **`us.xai.grok-4.7`**, env **`BEDROCK_MODEL_ID`**). Legacy **`XAI_MODEL`** is still read as a fallback in the handler environment only.
- TypeScript package `@aico/codebuddy` keeps **types, validation, HTTP client, and board-action parsing** only — no stand-in harness implementations.
- **IAM:** `bedrock:InvokeModel` / `bedrock:InvokeModelWithResponseStream` on allowed inference-profile ARNs (`infra/cdk/lib/bedrock-grok-permissions.ts`).
- **No** direct xAI API key in stack, repo, or Amplify.
- **Board actions:** harness skills may emit a `board-actions` JSON block; the portal shows Syncfusion **tool-call approval** (AI AssistView `requestToolApproval`) before applying local Kanban changes.

## Consequences

- Re-deploy CDK after changing model, IAM, or harness pin.
- API Gateway HTTP API returns a full JSON body today; the portal **simulates** streaming with `appendResponseText` until Lambda response streaming is wired.
- Supersedes stand-in portions of [ADR 0005](./0005-codebuddy-standin-xai.md) and xAI key notes in [ADR 0006](./0006-gen3-amplify-hosting-cdk-backend.md).

## AWS Marketplace

Enabling third-party models in the Bedrock console may prompt a **one-time AWS Marketplace subscription** for the payer account. That is completed in the console by an admin; the Lambda execution role does **not** need `aws-marketplace:*` for normal `Converse` after access is granted.