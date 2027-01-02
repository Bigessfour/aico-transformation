# Staff Onboarding Guide

Self-sign-up is disabled on the AICO Transformation Portal (`https://aico-transformation-36y9s9.amplify.app`).
Administrators provision each staff account in the Cognito User Pool (`us-east-1_Le6GRIqz2`), and the staff member sets their permanent password on first sign-in.

## Administrator: Provisioning a Staff User

Prerequisites: AWS CLI configured with the `codeplatoon` profile (`us-east-1`, account `388691194728`).

1. Preview the command with `--dry-run`:
   ```bash
   ./scripts/add-staff-user.sh \
     --email jane@codeplatoon.org \
     --given-name Jane \
     --github-login janedoe \
     --dry-run
   ```
2. Create the user and send Cognito's invitation email (contains a one-time temporary password):
   ```bash
   ./scripts/add-staff-user.sh \
     --email jane@codeplatoon.org \
     --given-name Jane \
     --github-login janedoe
   ```
3. To create a user **without** sending an email (e.g., for testing or out-of-band password handoff), pass `--suppress-email` and `--temp-password`:
   ```bash
   ./scripts/add-staff-user.sh \
     --email test@example.com \
     --given-name Test \
     --suppress-email \
     --temp-password '<12+ char password>'
   ```

### Stored Attributes
- `email` (and `email_verified=true`): Sign-in identifier.
- `given_name`: First name for personalized portal greetings (#31).
- `custom:github_login` (optional): Maps the staff member to their assigned GitHub issues (#32).

### Removing a Staff User
```bash
aws cognito-idp admin-delete-user \
  --profile codeplatoon --region us-east-1 \
  --user-pool-id us-east-1_Le6GRIqz2 \
  --username jane@codeplatoon.org
```

## New Staff Member: First Sign-In

1. Open the portal at **https://aico-transformation-36y9s9.amplify.app**.
2. Enter your email address and the temporary password from your invitation email, then click **Sign in**.
3. On the **Set new password** screen, choose a permanent password that meets the Cognito policy:
   - At least **12 characters**
   - At least one uppercase letter, one lowercase letter, one number, and one symbol
4. Submit the new password. You will be signed straight into the Kanban ticket board with CodeBuddy enabled.
5. If you ever forget your password, click **Forgot password?** on the sign-in screen to receive a verification code by email.