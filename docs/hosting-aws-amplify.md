# Hosting on AWS (Amplify Gen3 + CDK backend)

**Target account:** `388691194728` (Code Platoon) · **Region:** `us-east-1` · **CLI profile:** `codeplatoon`

The portal is a **Gen3 Amplify** static app (`amplify.jsonc`) connected to GitHub **`codeplatoon-devops/aico-transformation`**. Staff Cognito and the CodeBuddy API are a **separate CDK stack** in `infra/cdk/`. All hosting is AWS; GitHub Pages is not used.

**Production:** https://aico-transformation-36y9s9.amplify.app  
**Live preview:** https://preview-5cg6--aico-transformation-36y9s9.amplify.app

See [ADR 0006](./adr/0006-gen3-amplify-hosting-cdk-backend.md) and [ADR 0007](./adr/0007-codebuddy-bedrock-grok.md).

## Architecture

| Piece | Technology |
| --- | --- |
| Portal static app | Amplify Gen3 (`aws amplifygen3 deploy`) → `apps/portal/dist` |
| Staff auth | Cognito user pool (CDK) — admin-created users only |
| CodeBuddy API | API Gateway HTTP API + Lambda `codebuddy-advise` (CDK) |
| CodeBuddy LLM | **Amazon Bedrock** Converse API — xAI Grok inference profiles |
| Default model | `us.xai.grok-4.7` (`BEDROCK_MODEL_ID` on Lambda) |

Allowed inference profiles (IAM + console): `us.xai.grok-4.7`, `global.xai.grok-4.7`, `us.xai.grok-4.6`, `global.xai.grok-4.6`. No xAI API key or SSM secret is required.

## Bedrock model access (Steve — before first CodeBuddy call)

1. Sign in to account **388691194728**, region **us-east-1**.
2. Open **Amazon Bedrock** → **Model access** (or **Provider access** / **Manage model access**, depending on console version).
3. Enable **xAI** models you plan to use (at least **Grok 4.7**; optionally Grok 4.6).
4. If the console prompts for **AWS Marketplace** acceptance for xAI, complete it once as a billing/admin user. The Lambda role does not need separate `aws-marketplace:*` permissions for normal `Converse` after access is granted.
5. In **Bedrock** → **Inference profiles** (or model catalog), confirm profiles such as `us.xai.grok-4.7` are available in `us-east-1`.

## Stack outputs (after `cdk deploy`)

| Output | Used as |
| --- | --- |
| `CognitoUserPoolId` | `VITE_COGNITO_USER_POOL_ID` |
| `CognitoUserPoolClientId` | `VITE_COGNITO_CLIENT_ID` |
| `CodeBuddyApiBaseUrl` | `VITE_CODEBUDDY_API_URL` (no trailing slash) |
| `AwsRegion` | `VITE_AWS_REGION` (typically `us-east-1`) |
| `BedrockModelId` | Lambda `BEDROCK_MODEL_ID` (informational) |

## One-time: CDK backend (Steve’s Mac)

Prerequisites: Node 20+, `npm ci` at repo root, AWS CLI profile `codeplatoon`, **Bedrock model access** (above).

```bash
cd /path/to/aico-transformation
npm ci
```

### Bootstrap CDK (once per account/region)

```bash
npx cdk bootstrap aws://388691194728/us-east-1 --profile codeplatoon
```

### Deploy stack

```bash
cd infra/cdk
# Optional model override (export wins over `cdk.json` context default):
export BEDROCK_MODEL_ID=us.xai.grok-4.6   # or: -c bedrockModelId=us.xai.grok-4.6
npx cdk deploy --profile codeplatoon --require-approval never
```

Note the **Outputs** at the end. IAM for Bedrock is defined in `infra/cdk/lib/bedrock-grok-permissions.ts` (inference profiles + cross-Region foundation-model ARNs).

The portal Cognito app client uses **SRP / username-password only** (`AllowedOAuthFlowsUserPoolClient: false`) — no hosted UI OAuth redirect.

If an earlier deploy **failed and rolled back**, Cognito may have left a **retained** user pool (same name `aico-transformation-staff`, different ID). A successful redeploy creates a **new** pool; delete the orphaned retained pool in the console when you no longer need it. The CDK stack uses `RemovalPolicy.DESTROY` on the pool while this is a prototype (stack delete can remove the pool when it is not retained).

### Extra CORS origins

Default `cdk.json` context includes localhost and the current preview URL. To add production or new preview URLs:

```bash
npx cdk deploy --profile codeplatoon \
  -c corsOrigins="http://localhost:5173,http://localhost:4173,https://preview-5cg6--aico-transformation-36y9s9.amplify.app,https://aico-transformation-36y9s9.amplify.app"
```

## Create a staff Cognito user

```bash
POOL_ID="<from CognitoUserPoolId output>"

/opt/homebrew/bin/aws cognito-idp admin-create-user \
  --profile codeplatoon \
  --region us-east-1 \
  --user-pool-id "$POOL_ID" \
  --username "steve@example.com" \
  --user-attributes Name=email,Value=steve@example.com Name=email_verified,Value=true \
  --desired-delivery-mediums EMAIL
```

User receives a temporary password and must set a new password on first sign-in (handled in the portal).

## Amplify Gen3: env vars + deploy

Set build-time variables for the **preview** environment (repeat for **production** with the same values unless you use separate pools):

```bash
cd /path/to/aico-transformation

POOL_ID="<CognitoUserPoolId>"
CLIENT_ID="<CognitoUserPoolClientId>"
API_URL="<CodeBuddyApiBaseUrl>"
REGION="us-east-1"

/opt/homebrew/bin/aws amplifygen3 var set \
  --env preview \
  SYNCFUSION_LICENSE_KEY "<your-syncfusion-key>"

/opt/homebrew/bin/aws amplifygen3 var set --env preview VITE_COGNITO_USER_POOL_ID "$POOL_ID"
/opt/homebrew/bin/aws amplifygen3 var set --env preview VITE_COGNITO_CLIENT_ID "$CLIENT_ID"
/opt/homebrew/bin/aws amplifygen3 var set --env preview VITE_CODEBUDDY_API_URL "$API_URL"
/opt/homebrew/bin/aws amplifygen3 var set --env preview VITE_AWS_REGION "$REGION"
```

Deploy:

```bash
/opt/homebrew/bin/aws amplifygen3 deploy --env preview
```

(`amplify.jsonc` exports those `VITE_*` names during the build step.)

## Local portal dev

```bash
cp apps/portal/.env.example apps/portal/.env
# Fill VITE_SYNCFUSION_LICENSE_KEY, VITE_COGNITO_*, VITE_CODEBUDDY_API_URL, VITE_AWS_REGION
npm run dev:portal
```

## Verify CodeBuddy

1. Open the Amplify preview URL (or local dev with `.env` set).
2. Sign in as staff.
3. Open a ticket → **Ask CodeBuddy** → suggested plan (`POST /codebuddy/advise` with Cognito JWT → Bedrock Converse).

## SAML (later)

Add a SAML IdP to the **same** Cognito user pool created by CDK (do not reuse Study Helper’s pool). Portal env vars stay the same.

## Amplify Gen3 build secrets

Configure `SYNCFUSION_LICENSE_KEY` (mapped to `VITE_SYNCFUSION_LICENSE_KEY` at build time) and the `VITE_COGNITO_*` / `VITE_CODEBUDDY_API_URL` variables in the Amplify Gen3 app settings for this repository — not in GitHub Pages workflows.

No `XAI_API_KEY` is used by this project after Bedrock cutover.
## Observability

The backend stack `AicoTransformationBackend` writes HTTP API access logs to `/aico/api-gateway/aico-codebuddy-access` (request id, time, method, route, path, status, response length, integration and authorizer errors; no authorization header).

- Dashboard: `AicoApiLambdaObservability` (API count/4xx/5xx, API latency, Lambda errors/throttles, invocations/duration, alarm status).
- CodeBuddy usage dashboard: `AicoCodeBuddyUsage`.
- Alarms: `aico-api-5xx`, `aico-github-issues-errors`, `aico-github-issues-throttles`, `aico-codebuddy-advise-errors`, `aico-codebuddy-advise-throttles`.
- Alarm actions publish to SNS topic `aico-transformation-ops-alerts`, which emails `bigessfour@gmail.com`. The subscription stays pending until that inbox confirms the AWS email.
