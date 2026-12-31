import * as iam from "aws-cdk-lib/aws-iam";
import type { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";

/** Inference profiles Steve confirmed in us-east-1 Bedrock catalog. */
export const GROK_INFERENCE_PROFILE_IDS = [
  "us.xai.grok-4.7",
  "global.xai.grok-4.7",
  "us.xai.grok-4.6",
  "global.xai.grok-4.6",
] as const;

/**
 * Grants Converse/Invoke on allowed Grok inference profiles plus foundation-model ARNs
 * those profiles may route to (required for cross-Region inference profiles).
 * @see https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-prereq.html
 */
export function grantBedrockGrokConverse(
  fn: NodejsFunction,
  scope: { account: string; region: string },
): void {
  const { account, region } = scope;
  const inferenceProfileArns = GROK_INFERENCE_PROFILE_IDS.map(
    (id) => `arn:aws:bedrock:${region}:${account}:inference-profile/${id}`,
  );

  fn.addToRolePolicy(
    new iam.PolicyStatement({
      sid: "BedrockGrokInferenceProfiles",
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: inferenceProfileArns,
    }),
  );

  fn.addToRolePolicy(
    new iam.PolicyStatement({
      sid: "BedrockGrokFoundationModelsCrossRegion",
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: [
        "arn:aws:bedrock:*::foundation-model/xai.grok-4.7",
        "arn:aws:bedrock:*::foundation-model/xai.grok-4.6",
        "arn:aws:bedrock:*::foundation-model/xai.grok-4.7:*",
        "arn:aws:bedrock:*::foundation-model/xai.grok-4.6:*",
      ],
    }),
  );
}