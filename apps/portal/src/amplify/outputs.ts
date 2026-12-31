import outputs from "../../../../amplify_outputs.json";

export type AmplifyOutputs = typeof outputs;

export function isProductionAmplify(): boolean {
  const pool = outputs.auth?.user_pool_id ?? "";
  return Boolean(pool && pool !== "local-dev-placeholder" && !pool.startsWith("REPLACE_"));
}

export function codebuddyApiUrl(): string {
  const url = (outputs as { custom?: { codebuddyApiUrl?: string } }).custom?.codebuddyApiUrl;
  return url?.trim() ?? "";
}

export function amplifyOutputs(): AmplifyOutputs {
  return outputs;
}