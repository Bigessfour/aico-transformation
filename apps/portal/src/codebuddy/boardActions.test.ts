import { describe, expect, it } from "vitest";
import { applyBoardAction } from "./boardActions";
import type { Ticket } from "../tickets/types";

const base: Ticket[] = [
  {
    Id: "T-001",
    Title: "First",
    Type: "Story",
    Status: "Triage",
    Priority: "Medium",
    Assignee: "UA",
    AssigneeName: "Unassigned",
    DueDate: "2026-01-15",
  },
];

describe("applyBoardAction", () => {
  it("moves a card when staff approves", () => {
    const next = applyBoardAction(base, {
      id: "1",
      type: "move_card",
      summary: "move",
      payload: { ticketId: "T-001", status: "To Do" },
    });
    expect(next[0]?.Status).toBe("To Do");
  });
});