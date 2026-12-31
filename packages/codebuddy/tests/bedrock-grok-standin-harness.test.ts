import { describe, expect, it, vi } from "vitest";
import {
  BedrockGrokStandInHarness,
  extractAssistantPlanText,
} from "../src/bedrock-grok-standin-harness";

describe("extractAssistantPlanText", () => {
  it("skips reasoning blocks and joins text blocks", () => {
    const plan = extractAssistantPlanText([
      { reasoningContent: { reasoningText: { text: "think" } } },
      { text: " Step one.\n" },
      { text: " Step two." },
    ] as never);
    expect(plan).toBe("Step one.\n\nStep two.");
  });
});

describe("BedrockGrokStandInHarness", () => {
  it("returns plan text from Converse output", async () => {
    const send = vi.fn().mockResolvedValue({
      output: {
        message: {
          content: [{ text: "  Split into two PRs.\n" }],
        },
      },
      stopReason: "end_turn",
    });

    const harness = new BedrockGrokStandInHarness({
      modelId: "us.xai.grok-4.7",
      client: { send } as unknown as import("@aws-sdk/client-bedrock-runtime").BedrockRuntimeClient,
    });

    const result = await harness.advise({
      title: "Fix CI",
      body: "Lint fails on main",
      labels: ["ci"],
    });

    expect(result.plan).toBe("Split into two PRs.");
    expect(result.model).toBe("us.xai.grok-4.7");
    expect(send).toHaveBeenCalledOnce();
    const cmd = send.mock.calls[0]![0];
    expect(cmd.input.inferenceConfig?.temperature).toBeUndefined();
    expect(cmd.input.additionalModelRequestFields).toEqual({ reasoning_effort: "low" });
  });
});