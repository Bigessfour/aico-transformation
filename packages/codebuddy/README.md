# `@aico/codebuddy`

Shared types, request limits, HTTP client, and board-action parsing for the staff portal.

| Export | Role |
| --- | --- |
| `TicketAdviceRequest` / `TicketAdviceResponse` | HTTP contract for `POST /codebuddy/advise` |
| `BoardActionProposal` | Parsed `board-actions` JSON from harness skills |
| `validateTicketAdviceRequest` | Lambda-aligned body validation (TypeScript tests) |
| `CodeBuddyHttpClient` | Browser → API Gateway with Cognito JWT headers |

## Harness (Python, Lambda only)

Julius’s harness lives under `packages/codebuddy/harness/` (vendored AICO-Codebuddy) with portal workspace `packages/codebuddy/workspace/`. Entrypoint: `packages/codebuddy/python/advise.py` → `infra/lambda/codebuddy-advise/handler.py`.

Bedrock transport: `packages/codebuddy/harness/src/codebuddy/bedrock.py`.

## Tests

```bash
npm run test --workspace=@aico/codebuddy
```

See [ADR 0007](../../docs/adr/0007-codebuddy-bedrock-grok.md).