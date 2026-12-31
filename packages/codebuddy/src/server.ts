/** Node / Lambda entry — avoid importing browser-only code. */
export { LIMITS, validateTicketAdviceRequest } from "./limits.js";
export { BedrockGrokStandInHarness } from "./bedrock-grok-standin-harness.js";
export { XaiStandInHarness } from "./xai-standin-harness.js";
export type { TicketAdviceRequest, TicketAdviceResponse } from "./types.js";