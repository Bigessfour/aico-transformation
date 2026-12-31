import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import type { APIGatewayProxyHandlerV2WithJWTAuthorizer } from "aws-lambda";
import {
  LIMITS,
  validateTicketAdviceRequest,
  XaiStandInHarness,
} from "@aico/codebuddy/server";

const ssm = new SSMClient({});
let cachedXaiKey: string | undefined;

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

async function resolveXaiApiKey(): Promise<string | undefined> {
  if (process.env.XAI_API_KEY?.trim()) {
    return process.env.XAI_API_KEY.trim();
  }
  if (cachedXaiKey) return cachedXaiKey;
  const paramName =
    process.env.XAI_API_KEY_PARAM_NAME?.trim() ?? "/aico-transformation/XAI_API_KEY";
  try {
    const res = await ssm.send(
      new GetParameterCommand({ Name: paramName, WithDecryption: true }),
    );
    cachedXaiKey = res.Parameter?.Value;
    return cachedXaiKey;
  } catch (err) {
    console.error("SSM XAI API key lookup failed", err);
    return undefined;
  }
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

  const apiKey = await resolveXaiApiKey();
  if (!apiKey) {
    return json(
      503,
      { error: "CodeBuddy is not configured (missing XAI API key parameter)." },
      origin,
    );
  }

  const model = process.env.XAI_MODEL?.trim() || "grok-3-mini";
  const fields = validated.value;
  const extra = parsed as Record<string, unknown>;

  try {
    const harness = new XaiStandInHarness({ apiKey, model });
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
    return json(502, { error: "CodeBuddy could not complete the request." }, origin);
  }
};