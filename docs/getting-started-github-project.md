# Create the GitHub Project (owner setup)

The agent seeding this repository cannot create a Project in your account. Complete these steps once on **codeplatoon-devops/aico-transformation** (or your fork) so the board matches the portal and issue templates.

## 1. Create the Project

1. Open the repository on GitHub → **Projects** → **New project**.
2. Choose **Board** layout.
3. Name it something like **AICO Transformation — Tickets**.

## 2. Add custom fields

In **Project settings → Fields**, create:

| Field name | Type | Values / notes |
| --- | --- | --- |
| **Status** | Single select | `Triage`, `To Do`, `In Progress`, `Review`, `Done` — must match portal columns exactly |
| **Due** | Date | Due date for the ticket |
| **Priority** | Single select | `High`, `Medium`, `Low` |
| **Source** | Text (optional) | Where the report came from; mirrors sketch “Source repo / link” |

Use the Project **Priority** field rather than priority labels.

## 3. Configure the board view

1. Group columns by **Status** in this order: Triage → To Do → In Progress → Review → Done.
2. Optional: add a **Backlog** view filtered to parked issues or a `parked` label.
3. Set visual policies if GitHub supports WIP hints: **In Progress** limit 4, **Review** limit 3 (team discipline; GitHub may not hard-enforce).

## 4. Link issues

- New issues from templates start in **Triage** (set default Status when creating from the board, or triage manually).
- Copy **proposed assignee** and **due date** from story templates into GitHub assignees and the **Due** field during triage.
- Use **sub-issues** (or parent links) for epic → story → task hierarchy.

## 5. Labels

Run the **Sync labels** workflow once (Actions → Sync labels → Run workflow), or merge a PR that triggers it, so repository labels match `.github/labels.yml`:

- **Type:** `type:epic`, `type:story`, `type:task`, `type:bug`, `type:chore`
- **Workflow:** `parked`, `agent-ready`, `blocked`, `duplicate`, `needs-info`

## 6. Next integration step (M1 → M2)

The portal Kanban starts **empty** until issue **#9** connects GitHub. To wire Issues + Project:

1. Create a GitHub App or OAuth flow with `read:project` / `project` and `repo` scopes (decision deferred; document in a ticket).
2. Implement `GitHubTicketsDataSource` in `apps/portal/src/tickets/` implementing `TicketsDataSource`.
3. Map Issue labels → ticket **Type**, Project **Status** → column, **Due** → due date, assignees → card display.

Until then, staff can manage truth in GitHub Projects while using the portal demo board for UX review.
## Portal wiring (Project 12)

The portal backend reads org Project **12** (`AICO Transformation`) over GraphQL with the stored fine-grained token (`Organization permissions → Projects: Read and write`).

- **Priority.** The Project **Priority** field is the source of truth when it is set to `High`, `Medium`, or `Low`. If the field is empty, the portal falls back to a `priority:*` label, then to `Medium`. Cards and the priority filter use this value.
- **Status.** Issue **status labels** (`status:triage`, `status:to-do`, `status:in-progress`, `status:review`, `status:done`) remain the source of truth for Kanban columns. Moving a card updates the label and, when the issue is on the Project, also sets the Project **Status** field to the same column. A Project Status that differs from the label does not move the card.
- **New tickets.** Creating a ticket in the portal adds the issue to Project 12 and sets Project Status to the starting column and Priority to `Medium`.
