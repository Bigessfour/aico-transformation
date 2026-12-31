export interface StaffAuthEnv {
  userPoolId: string;
  userPoolClientId: string;
  region: string;
}

export function staffAuthEnv(): StaffAuthEnv {
  return {
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID?.trim() ?? "",
    userPoolClientId: import.meta.env.VITE_COGNITO_CLIENT_ID?.trim() ?? "",
    region: import.meta.env.VITE_AWS_REGION?.trim() || "us-east-1",
  };
}

export function isStaffAuthConfigured(): boolean {
  const { userPoolId, userPoolClientId } = staffAuthEnv();
  return Boolean(userPoolId && userPoolClientId);
}

/** API Gateway base URL (no trailing slash), e.g. https://abc123.execute-api.us-east-1.amazonaws.com */
export function codebuddyApiBaseUrl(): string {
  const raw = import.meta.env.VITE_CODEBUDDY_API_URL?.trim() ?? "";
  return raw.replace(/\/$/, "");
}