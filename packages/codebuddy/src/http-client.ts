import type { TicketAdviceRequest, TicketAdviceResponse } from "./types.js";
import type { CodeBuddyHarness } from "./types.js";

export interface CodeBuddyHttpClientOptions {
  apiBaseUrl: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  fetchImpl?: typeof fetch;
}

/** Browser client for the Amplify HTTP API (Cognito JWT). */
export class CodeBuddyHttpClient implements CodeBuddyHarness {
  private readonly apiBaseUrl: string;
  private readonly getAuthHeaders: () => Promise<Record<string, string>>;
  private readonly fetchFn: typeof fetch;

  constructor(options: CodeBuddyHttpClientOptions) {
    this.apiBaseUrl = options.apiBaseUrl.replace(/\/$/, "");
    this.getAuthHeaders = options.getAuthHeaders;
    const baseFetch = options.fetchImpl ?? fetch.bind(globalThis);
    this.fetchFn = baseFetch;
  }

  async advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse> {
    const headers = await this.getAuthHeaders();
    const res = await this.fetchFn(`${this.apiBaseUrl}/codebuddy/advise`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify({
        title: request.title,
        body: request.body,
        labels: request.labels,
        type: request.type,
        status: request.status,
        priority: request.priority,
        intent: request.intent,
        stream: request.stream,
        messages: request.messages,
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(text || `CodeBuddy API ${res.status}`);
    }
    return JSON.parse(text) as TicketAdviceResponse;
  }
}