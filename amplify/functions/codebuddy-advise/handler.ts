import type { APIGatewayProxyHandlerV2WithJWTAuthorizer } from "aws-lambda";
import {
  LIMITS,
  validateTicketAdviceRequest,
  XaiStandInHarness,
} from "@aico/codebuddy/server";

const json = (statusCode: number, body: unknown) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  },
  body: JSON.stringify(body),
});

export const handler: APIGatewayProxyHandlerV2WithJWTAuthorizer = async (event) => {
  if (event.requestContext.http.method === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization,Content-Type",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
      },
      body: "",
    };
  }

  const claims = event.requestContext.authorizer.jwt.claims;
  if (!claims?.sub) {
    return json(401, { error: "Unauthorized — staff sign-in required." });
  }

  const rawBody = event.body ?? "";
  if (Buffer.byteLength(rawBody, "utf8") > LIMITS.maxRequestJsonBytes) {
    return json(413, { error: "Request body too large." });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody || "{}");
  } catch {
    return json(400, { error: "Invalid JSON body." });
  }

  const validated = validateTicketAdviceRequest(parsed);
  if (!validated.ok) {
    return json(400, { error: validated.error });
  }

  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return json(503, { error: "CodeBuddy is not configured (missing XAI_API_KEY)." });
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
    return json(200, result);
  } catch (err) {
    console.error("codebuddy-advise error", err);
    return json(502, { error: "CodeBuddy could not complete the request." });
  }
};