import type { TicketAdviceRequest, TicketAdviceResponse } from "./types.js";
import type { CodeBuddyHarness } from "./types.js";
import { LIMITS } from "./limits.js";

export type CodeBuddyErrorKind = "timeout" | "cancelled" | "unauthorized" | "validation" | "network" | "server";

export class CodeBuddyApiError extends Error {
  readonly kind: CodeBuddyErrorKind;
  readonly status?: number;

  constructor(kind: CodeBuddyErrorKind, message: string, status?: number) {
    super(message);
    this.name = "CodeBuddyApiError";
    this.kind = kind;
    this.status = status;
  }
}

// Longer than API Gateway's 29 seconds, so the server can return its timeout error first.
export const CODEBUDDY_CLIENT_TIMEOUT_MS = 32_000;

export function codeBuddyErrorMessage(err: unknown): string {
  if (err instanceof CodeBuddyApiError) return err.message;
  return "Something went wrong while CodeBuddy was responding. Please try again.";
}

function serverMessage(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { error?: unknown; message?: unknown };
    if (typeof parsed?.error === "string" && parsed.error.trim()) return parsed.error;
    if (typeof parsed?.message === "string" && parsed.message.trim()) return parsed.message;
  } catch {
    /* non-JSON error body */
  }
  return null;
}

export interface CodeBuddyHttpClientOptions {
  apiBaseUrl: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/** Browser client for the Amplify HTTP API (Cognito JWT). */
export class CodeBuddyHttpClient implements CodeBuddyHarness {
  private readonly apiBaseUrl: string;
  private readonly getAuthHeaders: () => Promise<Record<string, string>>;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly signal?: AbortSignal;

  constructor(options: CodeBuddyHttpClientOptions) {
    this.apiBaseUrl = options.apiBaseUrl.replace(/\/$/, "");
    this.getAuthHeaders = options.getAuthHeaders;
    const baseFetch = options.fetchImpl ?? fetch.bind(globalThis);
    this.fetchFn = baseFetch;
    this.timeoutMs = options.timeoutMs ?? CODEBUDDY_CLIENT_TIMEOUT_MS;
    this.signal = options.signal;
  }

  async advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse> {
    const payload = {
      title: request.title.slice(0, LIMITS.maxTitleChars),
      body: request.body,
      labels: request.labels?.slice(0, LIMITS.maxLabels).map((l) => l.slice(0, LIMITS.maxLabelChars)),
      type: request.type,
      status: request.status,
      priority: request.priority,
      intent: request.intent,
      stream: request.stream,
      messages: request.messages?.filter((m) => typeof m.content === "string" && m.content.trim().length > 0),
    };
    const bytes = () => new TextEncoder().encode(JSON.stringify(payload)).length;
    // Keep the most recent conversation turns that fit within the API's request limit.
    while (payload.messages && payload.messages.length > 0 && bytes() > LIMITS.maxRequestJsonBytes) {
      payload.messages = payload.messages.slice(1);
    }
    if (bytes() > LIMITS.maxRequestJsonBytes || payload.body.length > LIMITS.maxBodyChars) {
      throw new CodeBuddyApiError("validation", "This message is too long. Shorten it and try again.", 413);
    }
    const body = JSON.stringify(payload);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;

    const interrupted = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new CodeBuddyApiError("timeout", "CodeBuddy took too long to respond. Please try again."));
        controller.abort();
      }, this.timeoutMs);
      onAbort = () => {
        reject(new CodeBuddyApiError("cancelled", "CodeBuddy request was stopped."));
        controller.abort();
      };
      if (this.signal?.aborted) onAbort();
      else this.signal?.addEventListener("abort", onAbort, { once: true });
    });

    try {
      return await Promise.race([this.send(body, controller.signal), interrupted]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (onAbort) this.signal?.removeEventListener("abort", onAbort);
    }
  }

  private async send(body: string, signal: AbortSignal): Promise<TicketAdviceResponse> {
    let headers: Record<string, string>;
    try {
      headers = await this.getAuthHeaders();
    } catch {
      throw new CodeBuddyApiError("unauthorized", "Your session has expired. Sign in again to use CodeBuddy.", 401);
    }
    if (signal.aborted) {
      throw new CodeBuddyApiError("cancelled", "CodeBuddy request was stopped.");
    }
    let res: Response;
    let text: string;
    try {
      res = await this.fetchFn(this.apiBaseUrl + "/codebuddy/advise", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body,
        signal,
      });
      text = await res.text();
    } catch {
      throw new CodeBuddyApiError("network", "Couldn't reach CodeBuddy. Check your connection and try again.");
    }
    if (!res.ok) {
      const detail = serverMessage(text);
      if (res.status === 401 || res.status === 403) {
        throw new CodeBuddyApiError("unauthorized", "Your session has expired. Sign in again to use CodeBuddy.", res.status);
      }
      if (res.status === 408 || res.status === 504) {
        throw new CodeBuddyApiError("timeout", "CodeBuddy took too long to respond. Please try again.", res.status);
      }
      if (res.status === 400 || res.status === 413 || res.status === 422) {
        throw new CodeBuddyApiError("validation", detail ? "CodeBuddy couldn't use this message: " + detail : "CodeBuddy couldn't use this message. Edit it and try again.", res.status);
      }
      if (res.status === 503 && detail) {
        throw new CodeBuddyApiError("server", detail, res.status);
      }
      throw new CodeBuddyApiError("server", "CodeBuddy is temporarily unavailable. Please try again in a moment.", res.status);
    }
    let parsed: TicketAdviceResponse;
    try {
      parsed = JSON.parse(text) as TicketAdviceResponse;
    } catch {
      throw new CodeBuddyApiError("server", "CodeBuddy returned an unexpected response. Please try again.", res.status);
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.plan !== "string") {
      throw new CodeBuddyApiError("server", "CodeBuddy returned an unexpected response. Please try again.", res.status);
    }
    return parsed;
  }
}
