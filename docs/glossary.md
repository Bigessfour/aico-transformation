# Agile in plain English

Agile means managing work in small pieces, releasing those pieces early, and adjusting based on feedback. The ticket system keeps track of those pieces. The suggested start is a simple Kanban board with a weekly review.

## Terms

| Term | Meaning |
| --- | --- |
| **Epic** | A large goal that takes several smaller pieces of work to finish, such as a daily brief of open tickets. |
| **Story (user story)** | A small feature described from the user’s point of view: *As a TA, I want a daily summary of open tickets, so that I know what needs attention.* |
| **Task** | One concrete piece of work someone can complete. |
| **Bug** | Something that exists but doesn’t work as expected, such as a ticket that doesn’t move when its card is dragged. |
| **Sub-task** | A smaller ticket nested under a parent ticket. |
| **Backlog** | The ordered list of work the team knows about but hasn’t started. Keep the most important items at the top. |
| **Sprint** | A fixed period, often one or two weeks, in which a team commits to finishing a chosen set of tickets. |
| **Board / Kanban** | A board where each ticket is a card and each column is a stage of work. With Kanban, work flows across the board continuously, without fixed sprints. |
| **Swimlane** | A horizontal row on the board that groups cards, for example by epic or by assignee. |
| **WIP limit** | A cap on work in progress: the most cards a column should hold at once. Finish something before starting more. |
| **Definition of Done** | The checklist every ticket must meet before it counts as finished. Here: acceptance criteria met, automated checks passing, and a human has approved the change. |
| **Acceptance criteria** | The conditions a specific ticket must satisfy. Example: the daily summary lists every open ticket with its assignee and due date. |
| **Story points** | A rough measure of how big or complex a ticket feels compared with others. They are optional and are not time tracking. Skip them at first. |
| **Retro** | Short for retrospective: a regular conversation about what went well, what didn’t, and what to change. |
| **Standup** | A short team check-in on what’s moving, what’s next, and what’s blocked. It can be a Slack message instead of a meeting. |
| **Milestone** | A named checkpoint made up of a group of tickets, such as *CodeBuddy can create and update tickets*. |

## Breaking down work (example)

1. **Epic:** Daily staff brief — staff see a summary of open tickets in one place.
2. **Story:** Summarize open tickets — staff see what’s open and what’s due.
3. **Story:** Ask CodeBuddy for the brief — staff request the same summary in chat.
4. **Tasks:** Read open tickets from the GitHub Project; show assignee and due date in the summary.