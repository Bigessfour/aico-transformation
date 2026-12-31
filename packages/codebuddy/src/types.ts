/** Ticket context sent to CodeBuddy (no student PII). */
export interface TicketAdviceRequest {
  title: string;
  body: string;
  labels?: string[];
  type?: string;
  status?: string;
  priority?: string;
}

export interface TicketAdviceResponse {
  /** Markdown or plain-text plan / next steps for staff review. */
  plan: string;
  model: string;
}

/** Julius's harness will implement this interface; stand-in uses xAI today. */
export interface CodeBuddyHarness {
  advise(request: TicketAdviceRequest): Promise<TicketAdviceResponse>;
}