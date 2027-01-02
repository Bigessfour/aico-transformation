import type { Ticket } from "../tickets/types";
import { STATUSES } from "../tickets/types";

const MAX_TITLE_CHARS = 80;

function trimTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  return clean.length > MAX_TITLE_CHARS ? clean.slice(0, MAX_TITLE_CHARS - 1) + "…" : clean;
}

/**
 * Formats a compact, size-bounded summary of open tickets for CodeBuddy context.
 * Keeps well under the advise Lambda's 8,000-char body / 12,000-byte JSON limits.
 */
export function formatBoardContext(tickets: Ticket[], maxChars = 3200): string {
  if (!tickets.length) {
    return "Open board: 0 tickets.";
  }
  const counts = STATUSES.map((s) => s + ": " + tickets.filter((t) => t.Status === s).length).join(", ");
  const header = "Open board (" + tickets.length + " tickets; " + counts + "):";
  const lines: string[] = [header];
  let used = header.length;

  for (let i = 0; i < tickets.length; i += 1) {
    const t = tickets[i];
    const assignee = t.AssigneeName || "Unassigned";
    const line = "- " + t.Id + " | " + trimTitle(t.Title) + " | " + t.Status + " | " + t.Priority + " | " + assignee;
    const remaining = tickets.length - i;
    const reserve = remaining > 1 ? 28 : 0;
    if (used + 1 + line.length + reserve > maxChars) {
      lines.push("… (+" + remaining + " more tickets)");
      break;
    }
    lines.push(line);
    used += 1 + line.length;
  }

  return lines.join("\n");
}
