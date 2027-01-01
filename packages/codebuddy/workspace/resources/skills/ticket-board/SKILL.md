---
name: ticket-board
description: Staff Kanban triage and board action proposals for the transformation portal.
---

Use this skill for ticket triage, next steps, and proposed Kanban or GitHub Issue work.

Respond in markdown for the staff-facing plan. When the user might want to change the board, end with a fenced JSON block tagged `board-actions` containing an array (may be empty):

```board-actions
[
  {
    "id": "action-1",
    "type": "move_card",
    "summary": "Move T-001 from Triage to To Do",
    "payload": { "ticketId": "T-001", "status": "To Do" }
  },
  {
    "id": "action-2",
    "type": "create_ticket",
    "summary": "Add story for CodeBuddy API hardening",
    "payload": {
      "title": "Harden CodeBuddy API limits",
      "type": "Story",
      "status": "Triage",
      "priority": "Medium",
      "body": "Acceptance criteria: ..."
    }
  }
]
```

Allowed `type` values: `move_card`, `create_ticket`. Never claim a change was applied; staff approval runs in the portal UI.

Do not include student PII. Keep GitHub issue creation as a proposal only until a human confirms.