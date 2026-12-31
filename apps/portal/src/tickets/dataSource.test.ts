import { describe, expect, it } from "vitest";
import { SampleTicketsDataSource } from "./dataSource";
import type { Ticket } from "./types";

const one: Ticket[] = [
  {
    Id: "T-1",
    Title: "Test",
    Type: "Story",
    Status: "Triage",
    Priority: "Low",
    Assignee: "UA",
    AssigneeName: "Unassigned",
    DueDate: "2099-12-31",
  },
];

describe("SampleTicketsDataSource", () => {
  it("lists and updates tickets in memory", async () => {
    const ds = new SampleTicketsDataSource(one);
    const list = await ds.listTickets();
    expect(list).toHaveLength(1);
    const updated = { ...list[0], Status: "To Do" as const };
    await ds.updateTicket(updated);
    const again = await ds.listTickets();
    expect(again[0].Status).toBe("To Do");
  });
});