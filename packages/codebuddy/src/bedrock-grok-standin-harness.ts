import {
  BedrockRuntimeClient,
  ConverseCommand,
  type BedrockRuntimeClientConfig,
  type ContentBlock,
} from "@aws-sdk/client-bedrock-runtime";
import { LIMITS } from "./limits.js";
import { CODEBUDDY_SYSTEM_PROMPT, formatTicketAdviceUserMessage } from "./prompt.js";
import type { CodeBuddyHarness, TicketAdviceRequest, TicketAdviceResponse } from "./types.js";

export interface BedrockGrokStandInHarnessOptions {
  /** Inference profile or model ID, e.g. `us.xai.grok-4.7`. */
  modelId: string;
  client?: BedrockRuntimeClient;
  clientConfig?: BedrockRuntimeClientConfig;
}

/** Collect assistant `text` blocks (Grok may emit `reasoningContent` before answer text). */
export function extractAssistantPlanText(content: ContentBlock[] | undefined): string | undefined {
  const chunks: string[] = [];
  for (const block of content ?? []) {
    if ("text" in block && typeof block.text === "string" && block.text.trim()) {
      chunks.push(block.text.trim());
    }
  }
  return chunks.length > 0 ? chunks.join("\n\n") : undefined;
}

function isGrokInferenceProfile(modelId: string): boolean {
  return /grok-4\.[67]/i.test(modelId);
}

export class BedrockGrokStandInHarness implements CodeBuddyHarness {
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(options: BedrockGrokStandInHarnessOptions) {
    this.modelId = options.modelId;
    this.client =
      options.client ??
      new BedrockRuntimeClient(
        options.clientConfig ?? { region: process.env.AWS_REGION ?? "us-east-1" },
      );
  }

  async advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse> {
    const userContent = formatTicketAdviceUserMessage(request);

    const response = await this.client.send(
      new ConverseCommand({
        modelId: this.modelId,
        system: [{ text: CODEBUDDY_SYSTEM_PROMPT }],
        messages: [
          {
            role: "user",
            content: [{ text: userContent }],
          },
        ],
        inferenceConfig: {
          maxTokens: LIMITS.bedrockConverseMaxTokens,
          // Grok 4.6/4.7 on Bedrock reject `temperature` on Converse.
        },
        ...(isGrokInferenceProfile(this.modelId)
          ? {
              additionalModelRequestFields: {
                reasoning_effort: "low",
              },
            }
          : {}),
      }),
    );

    const plan = extractAssistantPlanText(response.output?.message?.content);
    if (!plan) {
      if (response.stopReason === "max_tokens") {
        throw new Error(
          "Bedrock Converse hit max_tokens before producing answer text (reasoning may have consumed the budget).",
        );
      }
      throw new Error("Bedrock Converse returned an empty completion.");
    }

    if (plan.length > LIMITS.maxPlanChars) {
      return {
        plan: `${plan.slice(0, LIMITS.maxPlanChars)}…`,
        model: this.modelId,
      };
    }

    return { plan, model: this.modelId };
  }
}