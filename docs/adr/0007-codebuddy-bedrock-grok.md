# ADR 0007: CodeBuddy via Amazon Bedrock (xAI Grok)

## Status

Accepted

## Context

Code Platoon account `388691194728` / `us-east-1` offers xAI Grok through **Amazon Bedrock** inference profiles (`us.xai.grok-4.7`, `global.xai.grok-4.7`, `us.xai.grok-4.6`, `global.xai.grok-4.6`). Direct xAI API keys in SSM are unnecessary operational risk.

## Decision

- **`codebuddy-advise` Lambda** calls **`BedrockRuntimeClient.converse`** with default model **`us.xai.grok-4.7`**.
- Configure model via Lambda env **`BEDROCK_MODEL_ID`** (CDK context `bedrockModelId` at deploy). Legacy env **`XAI_MODEL`** is still read as a fallback only.
- **`BedrockGrokStandInHarness`** in `packages/codebuddy` implements **`CodeBuddyHarness`** (stand-in until Julius’s harness).
- **IAM:** `bedrock:InvokeModel` / `bedrock:InvokeModelWithResponseStream` on the allowed inference-profile ARNs in `us-east-1` plus foundation-model ARNs for cross-Region routes (`infra/cdk/lib/bedrock-grok-permissions.ts`).
- **Remove** SSM `/aico-transformation/XAI_API_KEY` from stack, docs, and handler.
- **Model access:** Human enables Grok in the Bedrock console before first invoke (see hosting doc). No xAI API key in the repo or Amplify.

## Consequences

- Re-deploy CDK after changing model or IAM allow list.
- `XaiStandInHarness` remains in the package for optional direct xAI testing but is **not** used in production Lambda.
- Supersedes the xAI API key portions of [ADR 0005](./0005-codebuddy-standin-xai.md) and [ADR 0006](./0006-gen3-amplify-hosting-cdk-backend.md).

## AWS Marketplace

Enabling third-party models in the Bedrock console may prompt a **one-time AWS Marketplace subscription** for the payer account. That is completed in the console by an admin; the Lambda execution role does **not** need `aws-marketplace:*` for normal `Converse` after access is granted. If your organization uses automated subscription flows, consult AWS Bedrock model-access docs for that account.