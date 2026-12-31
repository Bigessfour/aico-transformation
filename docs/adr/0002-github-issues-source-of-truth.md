# 2. GitHub Issues as source of truth, Kanban as a view

Date: 2025-12-31

## Status

Accepted

## Context

Leadership already uses GitHub for code review and issue tracking. The MVP needs a visible board (Kanban) without creating a second database of ticket state that can drift out of sync. Julius’s CodeBuddy harness may cache or mirror data, but staff should agree on one authoritative record.

## Decision

- **GitHub Issues** hold individual tickets (title, body, labels, assignees, sub-issue links).
- **One GitHub Project** groups those issues and stores workflow fields: `Status` (Triage → Done), `Due` (date), and `Priority` (High / Medium / Low).
- The **portal Kanban board** is a read/write view over that Project (via API once connected). Until then, it uses clearly labeled example data behind a `TicketsDataSource` interface.
- **No time-estimate or time-spent fields** anywhere in templates or the board.

## Consequences

- Setting up the GitHub Project and fields is a one-time owner task ([getting-started-github-project.md](../getting-started-github-project.md)).
- M2 (CodeBuddy) should read/write Issues and Project fields, not a parallel ticket store, unless an ADR documents a sync layer.
- Closing an issue via merged PR (`Closes #N`) moves work to Done on the board when integrated.