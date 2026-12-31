import type { APIGatewayProxyHandlerV2WithJWTAuthorizer } from "aws-lambda";
import {
  BedrockGrokStandInHarness,
  LIMITS,
  validateTicketAdviceRequest,
} from "@aico/codebuddy/server";

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_CORS_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(originHeader: string | undefined): Record<string, string> {
  const allowed = allowedOrigins();
  const origin = originHeader?.trim();
  const allowOrigin =
    origin && allowed.includes(origin) ? origin : allowed[0] ?? "http://localhost:5173";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    Vary: "Origin",
  };
}

const json = (
  statusCode: number,
  body: unknown,
  originHeader: string | undefined,
) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    ...corsHeaders(originHeader),
  },
  body: JSON.stringify(body),
});

function bedrockModelId(): string {
  return (
    process.env.BEDROCK_MODEL_ID?.trim() ||
    process.env.XAI_MODEL?.trim() ||
    "us.xai.grok-4.7"
  );
}

function isBedrockAccessDenied(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const name =
    err !== null && typeof err === "object" && "name" in err ? String(err.name) : "";
  return (
    name === "AccessDeniedException" ||
    /access\s*denied/i.test(message) ||
    /not authorized to invoke/i.test(message) ||
    /do(es)?n't have access to the model/i.test(message) ||
    /do not have access/i.test(message)
  );
}

export const handler: APIGatewayProxyHandlerV2WithJWTAuthorizer = async (event) => {
  const origin = event.headers?.origin ?? event.headers?.Origin;

  if (event.requestContext.http.method === "OPTIONS") {
    return {
      statusCode: 204,
      headers: corsHeaders(origin),
      body: "",
    };
  }

  const claims = event.requestContext.authorizer.jwt.claims;
  if (!claims?.sub) {
    return json(401, { error: "Unauthorized — staff sign-in required." }, origin);
  }

  const rawBody = event.body ?? "";
  if (Buffer.byteLength(rawBody, "utf8") > LIMITS.maxRequestJsonBytes) {
    return json(413, { error: "Request body too large." }, origin);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody || "{}");
  } catch {
    return json(400, { error: "Invalid JSON body." }, origin);
  }

  const validated = validateTicketAdviceRequest(parsed);
  if (!validated.ok) {
    return json(400, { error: validated.error }, origin);
  }

  const modelId = bedrockModelId();
  const fields = validated.value;
  const extra = parsed as Record<string, unknown>;

  try {
    const harness = new BedrockGrokStandInHarness({ modelId });
    const result = await harness.advise({
      title: fields.title,
      body: fields.body,
      labels: fields.labels,
      type: typeof extra.type === "string" ? extra.type : undefined,
      status: typeof extra.status === "string" ? extra.status : undefined,
      priority: typeof extra.priority === "string" ? extra.priority : undefined,
    });
    return json(200, result, origin);
  } catch (err) {
    console.error("codebuddy-advise error", err);
    if (isBedrockAccessDenied(err)) {
      return json(
        503,
        {
          error:
            "CodeBuddy cannot access the Bedrock model. Enable Grok in the Bedrock console and redeploy IAM if needed.",
        },
        origin,
      );
    }
    return json(502, { error: "CodeBuddy could not complete the request." }, origin);
  }
};