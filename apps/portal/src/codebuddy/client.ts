import { CodeBuddyHttpClient } from "@aico/codebuddy";
import { codebuddyApiUrl } from "../amplify/outputs";

export function createPortalCodeBuddyClient(getAuthHeaders: () => Promise<Record<string, string>>) {
  const base = codebuddyApiUrl();
  if (!base) {
    return null;
  }
  return new CodeBuddyHttpClient({
    apiBaseUrl: base,
    getAuthHeaders,
  });
}