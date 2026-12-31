import type { TicketAdviceRequest } from "./types.js";

export const CODEBUDDY_SYSTEM_PROMPT = `You are CodeBuddy, a staff assistant for an instructor/TA portal.
You help triage and plan work on GitHub tickets. You never handle student grades or personal data.
Respond with concise next steps: triage notes, suggested breakdown, risks, and what to confirm with a human before changing GitHub Issues.`;

export function formatTicketAdviceUserMessage(request: TicketAdviceRequest): string {
  return [
    `Title: ${request.title}`,
    `Type: ${request.type ?? "unknown"}`,
    `Status: ${request.status ?? "unknown"}`,
    `Priority: ${request.priority ?? "unknown"}`,
    `Labels: ${(request.labels ?? []).join(", ") || "none"}`,
    "",
    request.body,
  ].join("\n");
}