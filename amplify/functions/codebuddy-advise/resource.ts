import { defineFunction, secret } from "@aws-amplify/backend";

export const codebuddyAdvise = defineFunction({
  name: "codebuddy-advise",
  entry: "./handler.ts",
  timeoutSeconds: 30,
  memoryMB: 512,
  environment: {
    /** Override in Amplify Console → Environment variables if needed. */
    XAI_MODEL: "grok-3-mini",
    XAI_API_KEY: secret("XAI_API_KEY"),
  },
});