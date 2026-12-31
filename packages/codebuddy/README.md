# CodeBuddy integration package

Julius Bautista’s harness will plug in here. Until then, this package defines the **`CodeBuddyHarness`** interface and ships:

| Module | Role |
| --- | --- |
| `XaiStandInHarness` | Server stand-in calling xAI (`server` entry) |
| `CodeBuddyHttpClient` | Browser client → Amplify HTTP API |
| `validateTicketAdviceRequest` / `LIMITS` | Shared validation |

## Interface

```ts
import type { CodeBuddyHarness, TicketAdviceRequest } from "@aico/codebuddy";
```

Julius’s implementation should replace `XaiStandInHarness` in the Lambda handler while keeping the HTTP contract and auth gate.

## Local tests

```bash
npm run test --workspace=@aico/codebuddy
```

See [ADR 0005](../../docs/adr/0005-codebuddy-standin-xai.md).