import { describe, expect, it } from "vitest";
import { validateTicketAdviceRequest, LIMITS } from "../src/limits";

describe("validateTicketAdviceRequest", () => {
  it("accepts minimal valid payload", () => {
    const r = validateTicketAdviceRequest({ title: "Fix board", body: "Drag fails" });
    expect(r.ok).toBe(true);
  });

  it("rejects oversized title", () => {
    const r = validateTicketAdviceRequest({
      title: "x".repeat(LIMITS.maxTitleChars + 1),
      body: "ok",
    });
    expect(r.ok).toBe(false);
  });
});