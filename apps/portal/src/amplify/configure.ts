import { Amplify } from "aws-amplify";
import { amplifyOutputs, isProductionAmplify } from "./outputs";

let configured = false;

export function configureAmplify(): void {
  if (!isProductionAmplify() || configured) return;
  Amplify.configure(amplifyOutputs());
  configured = true;
}

export function isAuthEnabled(): boolean {
  return isProductionAmplify();
}