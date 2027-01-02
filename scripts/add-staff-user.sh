#!/usr/bin/env bash
set -euo pipefail

# Provision a staff user in the AICO Transformation Cognito User Pool.
# Usage:
#   ./scripts/add-staff-user.sh --email jane@codeplatoon.org --given-name Jane [--github-login janedoe] [--suppress-email] [--dry-run]

POOL_ID="${AICO_COGNITO_USER_POOL_ID:-us-east-1_Le6GRIqz2}"
REGION="${AWS_REGION:-us-east-1}"
PROFILE="${AWS_PROFILE:-codeplatoon}"
AWS_BIN="$(command -v aws || echo /opt/homebrew/bin/aws)"

EMAIL=""
GIVEN_NAME=""
GITHUB_LOGIN=""
TEMP_PASSWORD=""
SUPPRESS_EMAIL=0
DRY_RUN=0

usage() {
  cat <<'EOF'
Usage: scripts/add-staff-user.sh --email <email> --given-name <name> [options]

Options:
  --email <email>          Required. Staff member email address (also used as Cognito username).
  --given-name <name>      Required. Staff member first/given name (stored in given_name).
  --github-login <login>   Optional. GitHub username (stored in custom:github_login).
  --temp-password <pass>   Optional. Temporary password (must meet 12+ char policy).
  --suppress-email         Do not send Cognito's invitation email (for offline handoff or testing).
  --pool-id <id>           Cognito User Pool ID (default: us-east-1_Le6GRIqz2).
  --region <region>        AWS region (default: us-east-1).
  --profile <profile>      AWS CLI profile (default: codeplatoon).
  --dry-run                Print the AWS CLI command without executing it.
  -h, --help               Show this help text.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --email) EMAIL="${2:-}"; shift 2 ;;
    --given-name) GIVEN_NAME="${2:-}"; shift 2 ;;
    --github-login) GITHUB_LOGIN="${2:-}"; shift 2 ;;
    --temp-password) TEMP_PASSWORD="${2:-}"; shift 2 ;;
    --suppress-email) SUPPRESS_EMAIL=1; shift ;;
    --pool-id) POOL_ID="${2:-}"; shift 2 ;;
    --region) REGION="${2:-}"; shift 2 ;;
    --profile) PROFILE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

if [[ -z "$EMAIL" || -z "$GIVEN_NAME" ]]; then
  echo "Error: --email and --given-name are required." >&2
  usage >&2
  exit 2
fi

ATTRS=(
  "Name=email,Value=${EMAIL}"
  "Name=email_verified,Value=true"
  "Name=given_name,Value=${GIVEN_NAME}"
)
if [[ -n "$GITHUB_LOGIN" ]]; then
  ATTRS+=("Name=custom:github_login,Value=${GITHUB_LOGIN}")
fi

CMD=(
  "$AWS_BIN" cognito-idp admin-create-user
  --profile "$PROFILE"
  --region "$REGION"
  --user-pool-id "$POOL_ID"
  --username "$EMAIL"
  --user-attributes "${ATTRS[@]}"
)

if [[ "$SUPPRESS_EMAIL" -eq 1 ]]; then
  CMD+=(--message-action SUPPRESS)
else
  CMD+=(--desired-delivery-mediums EMAIL)
fi

if [[ -n "$TEMP_PASSWORD" ]]; then
  CMD+=(--temporary-password "$TEMP_PASSWORD")
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] ${CMD[*]}"
  exit 0
fi

"${CMD[@]}" --output json | python3 -c '
import json, sys
data = json.load(sys.stdin)
u = data.get("User", {})
print("Created staff user:", u.get("Username"), "| status:", u.get("UserStatus"))
'
