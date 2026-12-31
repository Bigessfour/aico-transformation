import type { CodeBuddyHarness, TicketAdviceRequest, TicketAdviceResponse } from "./types.js";
import { LIMITS } from "./limits.js";

const SYSTEM_PROMPT = `You are CodeBuddy, a staff assistant for an instructor/TA portal.
You help triage and plan work on GitHub tickets. You never handle student grades or personal data.
Respond with concise next steps: triage notes, suggested breakdown, risks, and what to confirm with a human before changing GitHub Issues.`;

export interface XaiStandInHarnessOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
}

export class XaiStandInHarness implements CodeBuddyHarness {
  private readonly fetchFn: typeof fetch;
  private readonly apiKey: string;
  private readonly model: string;

  constructor(options: XaiStandInHarnessOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model;
    this.fetchFn = options.fetchImpl ?? fetch.bind(globalThis);
  }

  async advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse> {
    const userContent = [
      `Title: ${request.title}`,
      `Type: ${request.type ?? "unknown"}`,
      `Status: ${request.status ?? "unknown"}`,
      `Priority: ${request.priority ?? "unknown"}`,
      `Labels: ${(request.labels ?? []).join(", ") || "none"}`,
      "",
      request.body,
    ].join("\n");

    const res = await this.fetchFn("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        max_tokens: LIMITS.maxResponseTokens,
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`xAI API error ${res.status}: ${text.slice(0, 200)}`);
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const plan = json.choices?.[0]?.message?.content?.trim();
    if (!plan) {
      throw new Error("xAI API returned an empty completion.");
    }
    return { plan, model: this.model };
  }
}