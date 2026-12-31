# Staff authentication (portal)

**Status:** In progress  
**Audience:** AICO staff using the Kanban portal  
**Owner:** @Bigessfour

## Problem

Staff need a secure sign-in experience before using CodeBuddy on tickets. Accounts are created by administrators in Cognito (no public registration).

## Solution

A Cognito-backed sign-in flow in the portal: sign in, set password on first login, confirm email if required, and self-service forgot/reset password when Cognito allows it.

The UI uses Syncfusion Essential React UI Kit **Tailwind** authentication blocks (see `features/staff-auth/README.md` for sources and license).

## Links

- Infrastructure: [hosting-aws-amplify.md](../hosting-aws-amplify.md) (CDK Cognito + Gen3 hosting)
- Code: `features/staff-auth/`