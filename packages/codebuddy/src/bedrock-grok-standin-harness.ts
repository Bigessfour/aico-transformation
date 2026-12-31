import {
  BedrockRuntimeClient,
  ConverseCommand,
  type BedrockRuntimeClientConfig,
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
          maxTokens: LIMITS.maxResponseTokens,
          temperature: 0.3,
        },
      }),
    );

    const block = response.output?.message?.content?.[0];
    const plan = block && "text" in block ? block.text?.trim() : undefined;
    if (!plan) {
      throw new Error("Bedrock Converse returned an empty completion.");
    }
    return { plan, model: this.modelId };
  }
}