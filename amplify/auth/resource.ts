import { defineAuth } from "@aws-amplify/backend";

/**
 * Staff authentication. Email is enabled for sandbox/bootstrap.
 * For production, add IAM Identity Center SAML the same way as the
 * AWS Certification Study Helper app (separate Cognito user pool / app client).
 * Do not reuse that app's pool or client IDs.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});