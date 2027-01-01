/** Shared request validation (Lambda + local tests). */
export { LIMITS, validateTicketAdviceRequest } from "./limits.js";
export type { TicketAdviceRequest, TicketAdviceResponse, BoardActionProposal } from "./types.js";
export { stripBoardActionsBlock, boardActionServerName, boardActionToolName } from "./board-actions.js";