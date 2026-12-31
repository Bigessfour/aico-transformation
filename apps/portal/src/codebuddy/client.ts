import { CodeBuddyHttpClient } from "@aico/codebuddy";
import { codebuddyApiBaseUrl } from "../config/staffEnv";

export function createPortalCodeBuddyClient(getAuthHeaders: () => Promise<Record<string, string>>) {
  const base = codebuddyApiBaseUrl();
  if (!base) {
    return null;
  }
  return new CodeBuddyHttpClient({
    apiBaseUrl: base,
    getAuthHeaders,
  });
}