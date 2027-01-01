import { afterEach, describe, expect, it } from "vitest";
import { CodeBuddyHttpClient } from "../src/http-client";

const request = { title: "Board", body: "What is blocked?" };
const auth = async () => ({ Authorization: "Bearer test" });

describe("CodeBuddyHttpClient", () => {
  const controllers: AbortController[] = [];
  afterEach(() => controllers.splice(0).forEach((c) => c.abort()));

  it("returns a successful answer", async () => {
    const client = new CodeBuddyHttpClient({
      apiBaseUrl: "https://api.example.com",
      getAuthHeaders: auth,
      fetchImpl: (async () => new Response(JSON.stringify({ plan: "Review WIP.", model: "test" }), { status: 200 })) as typeof fetch,
    });
    await expect(client.advise(request)).resolves.toMatchObject({ plan: "Review WIP." });
  });

  it("hides raw server errors", async () => {
    const client = new CodeBuddyHttpClient({
      apiBaseUrl: "https://api.example.com",
      getAuthHeaders: auth,
      fetchImpl: (async () => new Response("<html>Bad gateway</html>", { status: 502 })) as typeof fetch,
    });
    await expect(client.advise(request)).rejects.toMatchObject({ kind: "server", status: 502 });
  });

  it("times out and aborts the request", async () => {
    let signal: AbortSignal | null | undefined;
    const client = new CodeBuddyHttpClient({
      apiBaseUrl: "https://api.example.com",
      getAuthHeaders: auth,
      timeoutMs: 20,
      fetchImpl: ((_url: unknown, init?: RequestInit) => {
        signal = init?.signal;
        return new Promise(() => {});
      }) as typeof fetch,
    });
    await expect(client.advise(request)).rejects.toMatchObject({ kind: "timeout" });
    expect(signal?.aborted).toBe(true);
  });

  it("supports cancellation", async () => {
    const controller = new AbortController();
    controllers.push(controller);
    const client = new CodeBuddyHttpClient({
      apiBaseUrl: "https://api.example.com",
      getAuthHeaders: auth,
      signal: controller.signal,
      fetchImpl: (() => new Promise(() => {})) as typeof fetch,
    });
    const pending = client.advise(request);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  });

  it("trims older history to fit the request limit", async () => {
    let sent: { messages: { content: string }[] } | undefined;
    const client = new CodeBuddyHttpClient({
      apiBaseUrl: "https://api.example.com",
      getAuthHeaders: auth,
      fetchImpl: (async (_url: unknown, init?: RequestInit) => {
        sent = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ plan: "ok", model: "test" }), { status: 200 });
      }) as typeof fetch,
    });
    await client.advise({
      ...request,
      messages: [
        { role: "user", content: "a".repeat(7000) },
        { role: "assistant", content: "b".repeat(7000) },
      ],
    });
    expect(sent?.messages).toHaveLength(1);
    expect(sent?.messages[0].content.startsWith("b")).toBe(true);
  });
});
