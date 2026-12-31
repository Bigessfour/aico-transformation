# 5. CodeBuddy stand-in harness and xAI backend

Date: 2025-12-31

## Status

Accepted (production LLM path superseded by [ADR 0007](./0007-codebuddy-bedrock-grok.md) — Bedrock Grok; `XaiStandInHarness` kept for optional direct xAI dev only)

## Context

Julius Bautista’s CodeBuddy harness lives in a separate private repository. The MVP still needs a staff-facing “Ask CodeBuddy” action that returns suggested plans without exposing API keys in the browser.

## Decision

- Define **`CodeBuddyHarness`** in `packages/codebuddy` with a **thin xAI stand-in** (`XaiStandInHarness`) implemented server-side in Lambda.
- The browser uses **`CodeBuddyHttpClient`** with Cognito JWT headers only.
- **Model** is configurable via Lambda env `XAI_MODEL` (default `grok-3-mini`).
- **API key** only in Amplify secret `XAI_API_KEY` (repo Actions secret same name for future CI use).
- **Limits:** request JSON size, title/body/label caps, and `max_tokens` on completions (see `packages/codebuddy/src/limits.ts`).
- Julius’s harness can replace the stand-in by implementing the same interface server-side without portal changes.

## Consequences

- No student data in prompts; tickets use example fields only until GitHub sync lands.
- Julius integration ADR/update when his package is vendored or linked.