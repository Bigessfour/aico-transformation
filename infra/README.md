# Infrastructure

## CDK backend (staff auth + CodeBuddy API)

[`cdk/`](cdk/) deploys Cognito, Lambda, and HTTP API to Code Platoon account `388691194728` / `us-east-1`.

- Lambda handler: [`lambda/codebuddy-advise/handler.ts`](lambda/codebuddy-advise/handler.ts) → Amazon Bedrock Grok (`BedrockGrokStandInHarness`)
- Deploy guide: [docs/hosting-aws-amplify.md](../docs/hosting-aws-amplify.md)

```bash
npm ci
cd infra/cdk
npx cdk synth    # CI / local validation
npx cdk deploy --profile codeplatoon
```

Gen3 static hosting is configured at the repo root via [`amplify.jsonc`](../amplify.jsonc).

Additional infrastructure (GitHub Apps, webhooks, Terraform) will land here as leadership accepts those epics.