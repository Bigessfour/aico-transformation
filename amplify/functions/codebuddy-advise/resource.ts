import { defineFunction, secret } from "@aws-amplify/backend";

export const codebuddyAdvise = defineFunction({
  name: "codebuddy-advise",
  entry: "./handler.ts",
  timeoutSeconds: 30,
  memoryMB: 512,
  environment: {
    XAI_API_KEY: secret("XAI_API_KEY"),
  },
});