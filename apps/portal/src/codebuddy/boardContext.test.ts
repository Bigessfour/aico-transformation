import { describe, expect, it } from "vitest";
import { formatBoardContext } from "./boardContext";
import type { Ticket } from "../tickets/types";

function makeTicket(n: number, overrides: Partial<Ticket> = {}): Ticket {
  return {
    Id: "#" + n,
    Title: "Sample ticket number " + n,
    Type: "Story",
    Status: "Triage",
    Priority: "Medium",
    Assignee: "BI",
    AssigneeName: "Bigessfour",
    DueDate: "",
    GitHubIssue: n,
    ...overrides,
  };
}

describe("formatBoardContext", () => {
  it("lists number, title, status, priority, and assignee", () => {
    const text = formatBoardContext([
      makeTicket(8, { Title: "Epic MVP", Status: "In Progress", Priority: "High", AssigneeName: "Bigessfour" }),
      makeTicket(12, { Title: "Feedback button", Status: "Triage", Priority: "Low", AssigneeName: "Unassigned" }),
    ]);
    expect(text).toContain("Open board (2 tickets;");
    expect(text).toContain("- #8 | Epic MVP | In Progress | High | Bigessfour");
    expect(text).toContain("- #12 | Feedback button | Triage | Low | Unassigned");
  });

  it("truncates safely within maxChars", () => {
    const many = Array.from({ length: 120 }, (_, i) => makeTicket(i + 1, { Title: "A".repeat(100) }));
    const text = formatBoardContext(many, 600);
    expect(text.length).toBeLessThanOrEqual(620);
    expect(text).toContain("more tickets)");
  });
});
