export const LIMITS = {
  maxTitleChars: 500,
  maxBodyChars: 8_000,
  maxLabels: 20,
  maxLabelChars: 80,
  maxRequestJsonBytes: 12_000,
  /** xAI HTTP stand-in `max_tokens`. */
  maxResponseTokens: 800,
  /** Bedrock Converse budget (room for Grok reasoning + answer text). */
  bedrockConverseMaxTokens: 2_048,
  /** Trim plan text returned to the portal. */
  maxPlanChars: 12_000,
} as const;

export type TicketAdviceFields = {
  title: string;
  body: string;
  labels?: string[];
};

export function validateTicketAdviceRequest(
  input: unknown,
): { ok: true; value: TicketAdviceFields } | { ok: false; error: string } {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const raw = input as Record<string, unknown>;
  const title = raw.title;
  const body = raw.body;
  if (typeof title !== "string" || !title.trim()) {
    return { ok: false, error: "title is required." };
  }
  if (typeof body !== "string" || !body.trim()) {
    return { ok: false, error: "body is required." };
  }
  if (title.length > LIMITS.maxTitleChars) {
    return { ok: false, error: `title exceeds ${LIMITS.maxTitleChars} characters.` };
  }
  if (body.length > LIMITS.maxBodyChars) {
    return { ok: false, error: `body exceeds ${LIMITS.maxBodyChars} characters.` };
  }
  let labels: string[] | undefined;
  if (raw.labels !== undefined) {
    if (!Array.isArray(raw.labels)) {
      return { ok: false, error: "labels must be an array of strings." };
    }
    if (raw.labels.length > LIMITS.maxLabels) {
      return { ok: false, error: `labels exceeds ${LIMITS.maxLabels} items.` };
    }
    labels = [];
    for (const l of raw.labels) {
      if (typeof l !== "string") return { ok: false, error: "labels must be strings." };
      if (l.length > LIMITS.maxLabelChars) {
        return { ok: false, error: `label exceeds ${LIMITS.maxLabelChars} characters.` };
      }
      labels.push(l);
    }
  }
  return { ok: true, value: { title: title.trim(), body: body.trim(), labels } };
}