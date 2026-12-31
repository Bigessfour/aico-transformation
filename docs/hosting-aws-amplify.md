# Hosting on AWS Amplify Gen 2

**Target account:** `388691194728` (Code Platoon) · **Region:** `us-east-1` · **CLI profile:** `codeplatoon`

**Primary hosting** after merge of the Amplify PR. GitHub Pages remains available only via manual workflow dispatch ([hosting-github-pages.md](hosting-github-pages.md)).

## What gets deployed

| Piece | Technology |
| --- | --- |
| Portal static app | Amplify Hosting (Vite build `apps/portal/dist`) |
| Staff auth | Amazon Cognito (email now; SAML like Study Helper later) |
| CodeBuddy API | API Gateway HTTP API + Lambda `codebuddy-advise` |
| xAI | Server-side only via secret `XAI_API_KEY`, model `XAI_MODEL` |

## One-time console setup

1. **Sign in to AWS** with profile `codeplatoon` (IAM Identity Center or role — however Study Helper is accessed).
2. Open [Amplify Console](https://us-east-1.console.aws.amazon.com/amplify/home?region=us-east-1) in **us-east-1**.
3. **Create new app → Host web app → GitHub** → authorize → select **`Bigessfour/aico-transformation`** → branch **`main`**.
4. Amplify detects **`amplify.yml`**. Confirm:
   - **App root:** repository root (`.`)
   - **Frontend:** `apps/portal/dist`
   - **Backend:** Amplify Gen 2 (`ampx pipeline-deploy`)
5. **Environment variables** (Amplify → App → Hosting → Environment variables):
   - `SYNCFUSION_LICENSE_KEY` — Syncfusion Community license (frontend build)
   - `XAI_MODEL` — optional; applied to Lambda at **deploy** time (default `grok-3-mini` if unset)
6. **Secrets** (Amplify → App → **Secret management** or Gen 2 sandbox secrets):
   - `XAI_API_KEY` — xAI API key (**never** commit or put in Vite env)
7. **Staff SAML (recommended, match Study Helper):** In Cognito user pool (created by Amplify), add **SAML identity provider** for IAM Identity Center using a **new** app integration — do not reuse the Study Helper user pool or client IDs. Document metadata URL in a ticket after first deploy.
8. Save and **deploy**. Download/commit updated **`amplify_outputs.json`** from the build artifact or run sandbox deploy locally (below).

## CLI deploy (Steve)

Prerequisites: Node 20+, `npm ci` at repo root, AWS CLI profile `codeplatoon` with access to account `388691194728`.

### Option A — Amplify Hosting (recommended, matches CI)

After console connects GitHub, pushes to `main` deploy automatically. To trigger manually:

```bash
cd /path/to/aico-transformation
git checkout main
git pull
# Push a commit or use Amplify Console → Redeploy this version
```

### Option B — Sandbox (dev backend + test API)

```bash
cd /path/to/aico-transformation
npm ci
npx ampx sandbox --profile codeplatoon
```

When the sandbox starts:

1. Set secret: `npx ampx sandbox secret set XAI_API_KEY --profile codeplatoon` (paste key at prompt).
2. Copy generated **`amplify_outputs.json`** to the repo root (overwrites placeholders).
3. Local portal:

```bash
cp apps/portal/.env.example apps/portal/.env
# optional: VITE_SYNCFUSION_LICENSE_KEY=...
npm run dev:portal
```

### Option C — Pipeline deploy (same as Amplify build image)

Used internally by Hosting when `$AWS_APP_ID` and `$AWS_BRANCH` are set:

```bash
npm ci
npx ampx pipeline-deploy --branch main --app-id <YOUR_AMPLIFY_APP_ID> --profile codeplatoon
npm run build --workspace=@aico/portal
```

## GitHub repository secrets

| Secret | Used by |
| --- | --- |
| `SYNCFUSION_LICENSE_KEY` | GitHub Pages manual deploy (optional); mirror value in Amplify env |
| `XAI_API_KEY` | Reserved for future CI; **production uses Amplify secret** |

## Verify CodeBuddy

1. Open the Amplify hosting URL (or `npm run dev:portal` with real `amplify_outputs.json`).
2. Sign in (staff Cognito).
3. Open a ticket → **Ask CodeBuddy** → suggested plan appears (calls `POST /codebuddy/advise`).

## Cutover from GitHub Pages

1. Complete Amplify deploy and verify staff sign-in + CodeBuddy.
2. Update bookmarks to the Amplify URL.
3. Leave GitHub Pages on **workflow_dispatch** only, or disable Pages in repo Settings if no longer needed.