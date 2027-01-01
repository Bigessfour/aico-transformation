import type { BoardActionProposal, CreateTicketPayload, MoveCardPayload } from "@aico/codebuddy";
import type { Ticket, TicketPriority, TicketStatus, TicketType } from "../tickets/types";
import { STATUSES } from "../tickets/types";

export function applyBoardAction(tickets: Ticket[], action: BoardActionProposal): Ticket[] {
  if (action.type === "move_card") {
    const payload = action.payload as MoveCardPayload;
    if (!STATUSES.includes(payload.status as TicketStatus)) {
      return tickets;
    }
    const wanted = String(payload.ticketId || "").replace(/^#/, "");
    return tickets.map((t) => {
      const ids = [t.Id, t.GitHubIssue != null ? String(t.GitHubIssue) : ""].map((id) => id.replace(/^#/, ""));
      return ids.includes(wanted) ? { ...t, Status: payload.status as TicketStatus } : t;
    });
  }
  if (action.type === "create_ticket") {
    const payload = action.payload as CreateTicketPayload;
    const next = tickets.length + 1;
    const id = `T-${String(next).padStart(3, "0")}`;
    const row: Ticket = {
      Id: id,
      Title: payload.title,
      Type: (payload.type as TicketType) || "Story",
      Status: (payload.status as TicketStatus) || "Triage",
      Priority: (payload.priority as TicketPriority) || "Medium",
      Assignee: "UA",
      AssigneeName: "Unassigned",
      DueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    };
    return [...tickets, row];
  }
  return tickets;
}