import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cdk from "aws-cdk-lib";
import {
  CorsHttpMethod,
  HttpApi,
  HttpMethod,
} from "aws-cdk-lib/aws-apigatewayv2";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as cognito from "aws-cdk-lib/aws-cognito";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "../../..");

const XAI_PARAM_NAME = "/aico-transformation/XAI_API_KEY";

export class AicoBackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const corsOrigins =
      (this.node.tryGetContext("corsOrigins") as string | undefined)
        ?.split(",")
        .map((s) => s.trim())
        .filter(Boolean) ?? [
        "http://localhost:5173",
        "http://localhost:4173",
        "https://preview-5cg6--aico-transformation-36y9s9.amplify.app",
      ];

    const xaiModel =
      (this.node.tryGetContext("xaiModel") as string | undefined) ??
      process.env.XAI_MODEL ??
      "grok-3-mini";

    const userPool = new cognito.UserPool(this, "StaffUserPool", {
      userPoolName: "aico-transformation-staff",
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
    });

    const cfnPool = userPool.node.defaultChild as cognito.CfnUserPool;
    cfnPool.adminCreateUserConfig = {
      allowAdminCreateUserOnly: true,
    };

    const userPoolClient = userPool.addClient("PortalSpaClient", {
      userPoolClientName: "aico-portal-spa",
      authFlows: { userSrp: true, userPassword: true },
      generateSecret: false,
      preventUserExistenceErrors: true,
    });
    const cfnClient = userPoolClient.node.defaultChild as cognito.CfnUserPoolClient;
    cfnClient.allowedOAuthFlows = [];
    cfnClient.allowedOAuthScopes = [];
    cfnClient.callbackUrLs = [];
    cfnClient.supportedIdentityProviders = ["COGNITO"];

    const adviseFn = new NodejsFunction(this, "CodebuddyAdviseFn", {
      entry: join(repoRoot, "infra/lambda/codebuddy-advise/handler.ts"),
      handler: "handler",
      runtime: Runtime.NODEJS_20_X,
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      projectRoot: repoRoot,
      depsLockFilePath: join(repoRoot, "package-lock.json"),
      environment: {
        XAI_API_KEY_PARAM_NAME: XAI_PARAM_NAME,
        XAI_MODEL: xaiModel,
        ALLOWED_CORS_ORIGINS: corsOrigins.join(","),
      },
      bundling: {
        minify: true,
        sourceMap: true,
        target: "node20",
      },
    });

    const xaiParam = ssm.StringParameter.fromSecureStringParameterAttributes(
      this,
      "XaiApiKeyParam",
      { parameterName: XAI_PARAM_NAME },
    );
    xaiParam.grantRead(adviseFn);

    const authorizer = new HttpUserPoolAuthorizer("StaffJwtAuthorizer", userPool, {
      userPoolClients: [userPoolClient],
    });

    const integration = new HttpLambdaIntegration("CodebuddyAdviseIntegration", adviseFn);

    const httpApi = new HttpApi(this, "CodebuddyHttpApi", {
      apiName: "aico-codebuddy",
      corsPreflight: {
        allowMethods: [CorsHttpMethod.POST, CorsHttpMethod.OPTIONS],
        allowOrigins: corsOrigins,
        allowHeaders: ["Authorization", "Content-Type"],
      },
      createDefaultStage: true,
    });

    httpApi.addRoutes({
      path: "/codebuddy/advise",
      methods: [HttpMethod.POST],
      integration,
      authorizer,
    });

    const apiBaseUrl = httpApi.url ?? "";

    new cdk.CfnOutput(this, "CognitoUserPoolId", {
      value: userPool.userPoolId,
      exportName: "AicoCognitoUserPoolId",
    });
    new cdk.CfnOutput(this, "CognitoUserPoolClientId", {
      value: userPoolClient.userPoolClientId,
      exportName: "AicoCognitoUserPoolClientId",
    });
    new cdk.CfnOutput(this, "CodeBuddyApiBaseUrl", {
      value: apiBaseUrl.replace(/\/$/, ""),
      exportName: "AicoCodeBuddyApiBaseUrl",
    });
    new cdk.CfnOutput(this, "AwsRegion", {
      value: this.region,
      exportName: "AicoAwsRegion",
    });
    new cdk.CfnOutput(this, "XaiApiKeyParameterName", {
      value: XAI_PARAM_NAME,
      description: "SSM SecureString — set before first CodeBuddy call",
    });
  }
}