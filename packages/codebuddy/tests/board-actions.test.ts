import { describe, expect, it } from "vitest";
import { stripBoardActionsBlock } from "../src/board-actions";

describe("stripBoardActionsBlock", () => {
  it("parses board-actions JSON and removes the fence from the plan", () => {
    const text = `Plan here.

\`\`\`board-actions
[{"id":"a1","type":"move_card","summary":"Move T-001","payload":{"ticketId":"T-001","status":"To Do"}}]
\`\`\``;
    const { plan, actions } = stripBoardActionsBlock(text);
    expect(plan).toBe("Plan here.");
    expect(actions).toHaveLength(1);
    expect(actions[0]?.type).toBe("move_card");
  });

  it("returns empty actions when block is invalid", () => {
    const { actions } = stripBoardActionsBlock("No block");
    expect(actions).toEqual([]);
  });
});