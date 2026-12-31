# 3. Syncfusion under Community License while personal; revisit on adoption

Date: 2025-12-31

## Status

Accepted

## Context

The project sketch includes a React Kanban starter built with `@syncfusion/ej2-react-kanban` 36.x. Syncfusion requires a license key for production use. Stephen McKitrick holds a Syncfusion Community License suitable for personal / sub-$1M revenue use. Code Platoon’s revenue exceeds the Community tier limit if the organization adopts this codebase.

## Decision

- Use **Syncfusion React Kanban** in `apps/portal` for M1, with the license key supplied via `VITE_SYNCFUSION_LICENSE_KEY` (local `.env` only, never committed).
- Document the Community License assumption in [vision.md](../vision.md).
- **Revisit this ADR** if Code Platoon adopts the repo: either procure a commercial Syncfusion license, switch to a free drag-and-drop library (for example dnd-kit), or embed GitHub Projects’ native board.

## Consequences

- Each developer needs their own key in `.env` for a clean UI (no trial banner).
- CI builds may run without a key; a trial banner in automated screenshots is acceptable until secrets are configured for preview environments.