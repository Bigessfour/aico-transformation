import { execSync } from "node:child_process";
import { cpSync, mkdirSync } from "node:fs";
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
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";
import { grantBedrockGrokConverse } from "./bedrock-grok-permissions.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "../../..");

const DEFAULT_BEDROCK_MODEL_ID = "us.xai.grok-4.7";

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
        "https://aico-transformation-36y9s9.amplify.app",
      ];

    const bedrockModelId =
      process.env.BEDROCK_MODEL_ID ??
      process.env.XAI_MODEL ??
      (this.node.tryGetContext("bedrockModelId") as string | undefined) ??
      DEFAULT_BEDROCK_MODEL_ID;

    const userPool = new cognito.UserPool(this, "StaffUserPool", {
      userPoolName: "aico-transformation-staff",
      /** Prototype stack — pool is replaceable; a failed deploy may leave a retained pool in the account until removed manually. */
      removalPolicy: cdk.RemovalPolicy.DESTROY,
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
    // Amplify Auth uses USER_SRP / USER_PASSWORD — no hosted UI / OAuth redirect.
    const cfnClient = userPoolClient.node.defaultChild as cognito.CfnUserPoolClient;
    cfnClient.allowedOAuthFlowsUserPoolClient = false;

    const codebuddyPackage = join(repoRoot, "packages/codebuddy");
    const lambdaDir = join(repoRoot, "infra/lambda/codebuddy-advise");
    const adviseFn = new lambda.Function(this, "CodebuddyAdviseFn", {
      handler: "handler.handler",
      runtime: lambda.Runtime.PYTHON_3_12,
      // Bedrock reads stop after 22s; the handler returns a JSON timeout error after 25s.
      timeout: cdk.Duration.seconds(28),
      memorySize: 512,
      environment: {
        BEDROCK_MODEL_ID: bedrockModelId,
        CODEBUDDY_PROVIDER: "bedrock",
        ALLOWED_CORS_ORIGINS: corsOrigins.join(","),
      },
      code: lambda.Code.fromAsset(lambdaDir, {
        bundling: {
          image: lambda.Runtime.PYTHON_3_12.bundlingImage,
          command: [
            "bash",
            "-c",
            [
              "pip install -r requirements.txt -t /asset-output",
              "cp -au . /asset-output",
              "mkdir -p /asset-output/packages",
              "cp -au /asset-input/codebuddy /asset-output/packages/codebuddy",
            ].join(" && "),
          ],
          volumes: [
            {
              hostPath: codebuddyPackage,
              containerPath: "/asset-input/codebuddy",
            },
          ],
          local: {
            tryBundle(outputDir: string): boolean {
              const pipTarget = ["pip3", "python3 -m pip"];
              let installed = false;
              for (const pip of pipTarget) {
                try {
                  execSync(`${pip} install -r requirements.txt -t "${outputDir}"`, {
                    cwd: lambdaDir,
                    stdio: "pipe",
                  });
                  installed = true;
                  break;
                } catch {
                  /* try next pip */
                }
              }
              if (!installed) return false;
              cpSync(join(lambdaDir, "handler.py"), join(outputDir, "handler.py"));
              mkdirSync(join(outputDir, "packages"), { recursive: true });
              cpSync(codebuddyPackage, join(outputDir, "packages", "codebuddy"), { recursive: true });
              return true;
            },
          },
        },
      }),
    });

    grantBedrockGrokConverse(adviseFn, { account: this.account, region: this.region });

    const authorizer = new HttpUserPoolAuthorizer("StaffJwtAuthorizer", userPool, {
      userPoolClients: [userPoolClient],
    });

    const integration = new HttpLambdaIntegration("CodebuddyAdviseIntegration", adviseFn, {
      timeout: cdk.Duration.seconds(29),
    });

    const httpApi = new HttpApi(this, "CodebuddyHttpApi", {
      apiName: "aico-codebuddy",
      corsPreflight: {
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PATCH, CorsHttpMethod.OPTIONS],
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

    const githubToken = new secretsmanager.Secret(this, "GitHubIssuesToken", {
      secretName: "aico-transformation/github-token",
      description: "GitHub token for portal issue reads and writes. Replace the placeholder; do not commit a token.",
      secretStringValue: cdk.SecretValue.unsafePlainText("PLACEHOLDER"),
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const issuesFn = new lambda.Function(this, "GitHubIssuesFn", {
      handler: "handler.handler",
      runtime: lambda.Runtime.PYTHON_3_12,
      timeout: cdk.Duration.seconds(20),
      memorySize: 256,
      environment: {
        ALLOWED_CORS_ORIGINS: corsOrigins.join(","),
        GITHUB_REPOSITORY: "codeplatoon-devops/aico-transformation",
        GITHUB_TOKEN_SECRET_ID: githubToken.secretName,
      },
      code: lambda.Code.fromAsset(join(repoRoot, "infra/lambda/github-issues")),
    });
    githubToken.grantRead(issuesFn);

    const issuesIntegration = new HttpLambdaIntegration("GitHubIssuesIntegration", issuesFn);
    for (const route of [
      { path: "/issues", methods: [HttpMethod.GET, HttpMethod.POST] },
      { path: "/issues/{number}", methods: [HttpMethod.PATCH] },
    ]) {
      httpApi.addRoutes({
        path: route.path,
        methods: route.methods,
        integration: issuesIntegration,
        authorizer,
      });
    }

    new cdk.CfnOutput(this, "GitHubTokenSecretName", {
      value: githubToken.secretName,
      description: "Secrets Manager secret that holds the GitHub token for issue writes",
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

    // #23 CodeBuddy AI usage, cost, and latency dashboard + alarms (EMF namespace AICO/CodeBuddy)
    const cbDimensions = { Model: bedrockModelId, Intent: "chat" };
    const cbRequests = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "Requests",
      dimensionsMap: cbDimensions,
      statistic: "Sum",
      period: cdk.Duration.minutes(5),
    });
    const cbErrors = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "Errors",
      dimensionsMap: cbDimensions,
      statistic: "Sum",
      period: cdk.Duration.minutes(5),
    });
    const cbLatencyP95 = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "LatencyMs",
      dimensionsMap: cbDimensions,
      statistic: "p95",
      period: cdk.Duration.minutes(5),
    });
    const cbInputTokens = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "InputTokens",
      dimensionsMap: cbDimensions,
      statistic: "Sum",
      period: cdk.Duration.minutes(5),
    });
    const cbOutputTokens = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "OutputTokens",
      dimensionsMap: cbDimensions,
      statistic: "Sum",
      period: cdk.Duration.minutes(5),
    });
    const cbCostUsd = new cloudwatch.Metric({
      namespace: "AICO/CodeBuddy",
      metricName: "EstimatedCostUsd",
      dimensionsMap: cbDimensions,
      statistic: "Sum",
      period: cdk.Duration.hours(1),
    });

    new cloudwatch.Alarm(this, "CodeBuddyChatErrorsAlarm", {
      alarmName: "aico-codebuddy-chat-errors",
      metric: cbErrors,
      threshold: 5,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: "CodeBuddy chat requests returned 5+ errors in 5 minutes",
    });

    new cloudwatch.Alarm(this, "CodeBuddyChatLatencyAlarm", {
      alarmName: "aico-codebuddy-chat-latency-p95",
      metric: cbLatencyP95,
      threshold: 18000,
      evaluationPeriods: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: "CodeBuddy chat p95 latency exceeded 18s across two 5-minute windows",
    });

    const usageDashboard = new cloudwatch.Dashboard(this, "CodeBuddyUsageDashboard", {
      dashboardName: "AicoCodeBuddyUsage",
    });
    usageDashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: "CodeBuddy Requests & Errors (5m)",
        left: [cbRequests, cbErrors],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "CodeBuddy Latency p95 (ms)",
        left: [cbLatencyP95],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "CodeBuddy Tokens (5m)",
        left: [cbInputTokens, cbOutputTokens],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "CodeBuddy Estimated Cost USD (1h)",
        left: [cbCostUsd],
        width: 12,
      }),
    );

    new cdk.CfnOutput(this, "CodeBuddyUsageDashboardName", {
      value: usageDashboard.dashboardName,
      description: "CloudWatch dashboard for CodeBuddy token usage, cost, and latency",
    });

    new cdk.CfnOutput(this, "BedrockModelId", {
      value: bedrockModelId,
      description: "Bedrock inference profile used by CodeBuddy Lambda (override via CDK context bedrockModelId)",
    });
  }
}