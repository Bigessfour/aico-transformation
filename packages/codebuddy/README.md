# `@aico/codebuddy`

Shared types, limits, HTTP client, and **stand-in** harnesses for the staff portal.

| Export | Role |
| --- | --- |
| `CodeBuddyHarness` | Interface Julius’s harness will implement |
| `BedrockGrokStandInHarness` | **Production** Lambda path — Bedrock `Converse` (xAI Grok inference profiles) |
| `XaiStandInHarness` | Optional direct xAI HTTP API (local/dev only; not deployed) |
| `CodeBuddyHttpClient` | Browser → API Gateway with auth headers |

```ts
import type { CodeBuddyHarness, TicketAdviceRequest } from "@aico/codebuddy";
```

Julius’s implementation should replace `BedrockGrokStandInHarness` in the Lambda handler while keeping the HTTP contract and auth gate.

## Tests

```bash
npm run test --workspace=@aico/codebuddy
```

See [ADR 0005](../../docs/adr/0005-codebuddy-standin-xai.md) and [ADR 0007](../../docs/adr/0007-codebuddy-bedrock-grok.md).