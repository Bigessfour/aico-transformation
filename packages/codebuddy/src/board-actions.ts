import type { BoardActionProposal, BoardActionType } from "./types.js";

const BLOCK_RE = /```board-actions\s*([\s\S]*?)```/i;

export function stripBoardActionsBlock(text: string): { plan: string; actions: BoardActionProposal[] } {
  const match = BLOCK_RE.exec(text);
  if (!match) {
    return { plan: text.trim(), actions: [] };
  }
  const plan = text.replace(BLOCK_RE, "").trim();
  let actions: BoardActionProposal[] = [];
  try {
    const parsed = JSON.parse(match[1].trim()) as unknown;
    if (Array.isArray(parsed)) {
      actions = parsed.filter(isBoardActionProposal);
    }
  } catch {
    actions = [];
  }
  return { plan, actions };
}

function isBoardActionProposal(value: unknown): value is BoardActionProposal {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  const type = row.type;
  if (type !== "move_card" && type !== "create_ticket") return false;
  return (
    typeof row.id === "string" &&
    typeof row.summary === "string" &&
    typeof row.payload === "object" &&
    row.payload !== null
  );
}

export function boardActionServerName(type: BoardActionType): string {
  return type === "move_card" ? "kanban" : "kanban";
}

export function boardActionToolName(type: BoardActionType): string {
  return type === "move_card" ? "move_card" : "create_ticket";
}