import { defineBackend } from "@aws-amplify/backend";
import { Stack } from "aws-cdk-lib";
import {
  CorsHttpMethod,
  HttpApi,
  HttpMethod,
} from "aws-cdk-lib/aws-apigatewayv2";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { Policy, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { auth } from "./auth/resource.js";
import { codebuddyAdvise } from "./functions/codebuddy-advise/resource.js";

const backend = defineBackend({
  auth,
  codebuddyAdvise,
});

const apiStack = backend.createStack("codebuddy-api-stack");

const userPoolAuthorizer = new HttpUserPoolAuthorizer("StaffUserPoolAuthorizer", backend.auth.resources.userPool, {
  userPoolClients: [backend.auth.resources.userPoolClient],
});

const lambdaIntegration = new HttpLambdaIntegration(
  "CodebuddyAdviseIntegration",
  backend.codebuddyAdvise.resources.lambda,
);

const httpApi = new HttpApi(apiStack, "CodebuddyHttpApi", {
  apiName: "aico-codebuddy",
  corsPreflight: {
    allowMethods: [CorsHttpMethod.POST, CorsHttpMethod.OPTIONS],
    allowOrigins: ["*"],
    allowHeaders: ["Authorization", "Content-Type"],
  },
  createDefaultStage: true,
});

httpApi.addRoutes({
  path: "/codebuddy/advise",
  methods: [HttpMethod.POST],
  integration: lambdaIntegration,
  authorizer: userPoolAuthorizer,
});

const invokePolicy = new Policy(apiStack, "CodebuddyInvokePolicy", {
  statements: [
    new PolicyStatement({
      actions: ["execute-api:Invoke"],
      resources: [`arn:aws:execute-api:${Stack.of(apiStack).region}:${Stack.of(apiStack).account}:${httpApi.apiId}/*`],
    }),
  ],
});

backend.auth.resources.authenticatedUserIamRole.attachInlinePolicy(invokePolicy);

backend.addOutput({
  custom: {
    codebuddyApiUrl: httpApi.url,
    awsRegion: Stack.of(apiStack).region,
  },
});