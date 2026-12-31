import { Amplify } from "aws-amplify";
import { isStaffAuthConfigured, staffAuthEnv } from "../config/staffEnv";

let configured = false;

export function configureAmplify(): void {
  if (!isStaffAuthConfigured() || configured) return;
  const { userPoolId, userPoolClientId } = staffAuthEnv();
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId,
        userPoolClientId,
        loginWith: { email: true },
      },
    },
  });
  configured = true;
}

export function isAuthEnabled(): boolean {
  return isStaffAuthConfigured();
}