# Hosting on AWS (Amplify Gen3 + CDK backend)

**Target account:** `388691194728` (Code Platoon) · **Region:** `us-east-1` · **CLI profile:** `codeplatoon`

The portal is a **Gen3 Amplify** static app (`amplify.jsonc`). Staff Cognito and the CodeBuddy API are a **separate CDK stack** in `infra/cdk/`. GitHub Pages remains manual-only ([hosting-github-pages.md](hosting-github-pages.md)).

**Live preview (Steve):** https://preview-5cg6--aico-transformation-36y9s9.amplify.app

See [ADR 0006](./adr/0006-gen3-amplify-hosting-cdk-backend.md).

## Architecture

| Piece | Technology |
| --- | --- |
| Portal static app | Amplify Gen3 (`aws amplifygen3 deploy`) → `apps/portal/dist` |
| Staff auth | Cognito user pool (CDK) — admin-created users only |
| CodeBuddy API | API Gateway HTTP API + Lambda `codebuddy-advise` (CDK) |
| xAI | SSM SecureString `/aico-transformation/XAI_API_KEY` (Lambda read) |
| xAI model | `XAI_MODEL` on Lambda (CDK context / env at deploy; default `grok-3-mini`) |

## Stack outputs (after `cdk deploy`)

| Output | Used as |
| --- | --- |
| `CognitoUserPoolId` | `VITE_COGNITO_USER_POOL_ID` |
| `CognitoUserPoolClientId` | `VITE_COGNITO_CLIENT_ID` |
| `CodeBuddyApiBaseUrl` | `VITE_CODEBUDDY_API_URL` (no trailing slash) |
| `AwsRegion` | `VITE_AWS_REGION` (typically `us-east-1`) |
| `XaiApiKeyParameterName` | `/aico-transformation/XAI_API_KEY` (SSM only) |

## One-time: CDK backend (Steve’s Mac)

Prerequisites: Node 20+, `npm ci` at repo root, AWS CLI profile `codeplatoon`.

```bash
cd /path/to/aico-transformation
npm ci
```

### Bootstrap CDK (once per account/region)

```bash
npx cdk bootstrap aws://388691194728/us-east-1 --profile codeplatoon
```

Run from `infra/cdk` (or pass `-a`):

```bash
cd infra/cdk
```

### Store xAI API key (never print it)

Export the key in your shell, then write it to SSM without echoing:

```bash
# Set locally — do not commit; do not paste into Slack
export XAI_API_KEY='…'

/opt/homebrew/bin/aws ssm put-parameter \
  --profile codeplatoon \
  --region us-east-1 \
  --name /aico-transformation/XAI_API_KEY \
  --type SecureString \
  --value "$XAI_API_KEY" \
  --overwrite
```

Optional model override at deploy time:

```bash
cd infra/cdk
export XAI_MODEL=grok-3-mini   # optional
npx cdk deploy --profile codeplatoon --require-approval never
```

Note the **Outputs** at the end.

### Extra CORS origins

Default `cdk.json` context includes localhost and the current preview URL. To add production or new preview URLs:

```bash
npx cdk deploy --profile codeplatoon \
  -c corsOrigins="http://localhost:5173,http://localhost:4173,https://preview-5cg6--aico-transformation-36y9s9.amplify.app,https://main--aico-transformation-36y9s9.amplify.app"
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
3. Open a ticket → **Ask CodeBuddy** → suggested plan (`POST /codebuddy/advise` with Cognito JWT).

## SAML (later)

Add a SAML IdP to the **same** Cognito user pool created by CDK (do not reuse Study Helper’s pool). Portal env vars stay the same.

## GitHub Actions secrets

| Secret | Used by |
| --- | --- |
| `SYNCFUSION_LICENSE_KEY` | GitHub Pages manual deploy (optional) |

`XAI_API_KEY` stays in **SSM** in AWS; do not add to GitHub.