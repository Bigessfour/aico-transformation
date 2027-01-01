import { describe, expect, it, vi } from "vitest";
import { GitHubTicketsDataSource, issueToTicket } from "./githubIssues";

describe("GitHub issue mapping", () => {
  it("maps number, labels, assignee, and link onto a card", () => {
    const ticket = issueToTicket({
      number: 9,
      title: "Connect Kanban",
      body: "Load issues",
      labels: ["type:story", "status:triage"],
      type: "Story",
      status: "Triage",
      priority: "Medium",
      assignee: "Bigessfour",
      assigneeInitials: "BI",
      url: "https://github.com/codeplatoon-devops/aico-transformation/issues/9",
    });
    expect(ticket.Id).toBe("#9");
    expect(ticket.GitHubIssue).toBe(9);
    expect(ticket.Labels).toContain("type:story");
    expect(ticket.Body).toBe("Load issues");
    expect(ticket.Url).toContain("/issues/9");
  });

  it("lists issues through the authenticated API", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          writesEnabled: false,
          authenticated: false,
          issues: [
            {
              number: 8,
              title: "Epic",
              body: "",
              labels: ["type:epic"],
              type: "Epic",
              status: "Triage",
              priority: "Medium",
              assignee: "",
              assigneeInitials: "UA",
              url: "https://github.com/codeplatoon-devops/aico-transformation/issues/8",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const ds = new GitHubTicketsDataSource("https://api.example.com", async () => ({ Authorization: "Bearer test" }));
    const tickets = await ds.listTickets();
    expect(tickets).toHaveLength(1);
    expect(tickets[0].Id).toBe("#8");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/issues",
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer test" }) }),
    );
    vi.unstubAllGlobals();
  });
});
