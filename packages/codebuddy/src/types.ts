/** Ticket context sent to CodeBuddy (no student PII). */
export interface TicketAdviceRequest {
  title: string;
  body: string;
  labels?: string[];
  type?: string;
  status?: string;
  priority?: string;
  /** chat = side panel thread; user-story = inline rewrite; ticket-advise = default triage */
  intent?: "chat" | "ticket-advise" | "user-story";
  stream?: boolean;
  messages?: { role: "user" | "assistant"; content: string }[];
}

export type BoardActionType = "move_card" | "create_ticket";

export interface MoveCardPayload {
  ticketId: string;
  status: string;
}

export interface CreateTicketPayload {
  title: string;
  type: string;
  status: string;
  priority: string;
  body: string;
}

export interface BoardActionProposal {
  id: string;
  type: BoardActionType;
  summary: string;
  payload: MoveCardPayload | CreateTicketPayload;
}

export interface TicketAdviceResponse {
  /** Markdown or plain-text plan / next steps for staff review. */
  plan: string;
  model: string;
  actions?: BoardActionProposal[];
  supportsStreaming?: boolean;
  streamDelivered?: boolean;
}

export interface CodeBuddyHarness {
  advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse>;
}