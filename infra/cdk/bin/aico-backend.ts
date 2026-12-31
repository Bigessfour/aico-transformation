#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { AicoBackendStack } from "../lib/aico-backend-stack.js";

const app = new cdk.App();

new AicoBackendStack(app, "AicoTransformationBackend", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? "us-east-1",
  },
  description: "AICO staff Cognito + CodeBuddy HTTP API (Lambda, us-east-1)",
});