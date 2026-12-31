import { describe, expect, it, vi } from "vitest";
import { BedrockGrokStandInHarness } from "../src/bedrock-grok-standin-harness";

describe("BedrockGrokStandInHarness", () => {
  it("returns plan text from Converse output", async () => {
    const send = vi.fn().mockResolvedValue({
      output: {
        message: {
          content: [{ text: "  Split into two PRs.\n" }],
        },
      },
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
  });
});