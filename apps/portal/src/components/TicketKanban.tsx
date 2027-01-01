import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KanbanComponent,
  ColumnsDirective,
  ColumnDirective,
} from "@syncfusion/ej2-react-kanban";
import type { ActionEventArgs, CardClickEventArgs } from "@syncfusion/ej2-react-kanban";
import "@syncfusion/ej2-tailwind3-theme/styles/kanban/index.css";

import { useStaffAuth } from "../auth/StaffAuthContext";
import { createPortalCodeBuddyClient } from "../codebuddy/client";
import { codebuddyApiBaseUrl } from "../config/staffEnv";
import type { TicketsDataSource } from "../tickets/dataSource";
import { PRIORITIES, STATUSES, WIP_LIMITS, type Ticket, type TicketStatus } from "../tickets/types";
import { formatDue, isOverdue } from "../tickets/dueDate";
import "./TicketKanban.css";

const PRIORITY_COLOR: Record<Ticket["Priority"], string> = {
  High: "#d13438",
  Medium: "#f2a900",
  Low: "#3a7bd5",
};

const GITHUB_ISSUES_URL = "https://github.com/codeplatoon-devops/aico-transformation/issues";

const TYPE_LABEL: Record<Ticket["Type"], string> = {
  Epic: "Epic",
  Story: "Story",
  Bug: "Bug",
  Chore: "Chore",
};

export interface TicketKanbanProps {
  dataSource: TicketsDataSource;
}

export default function TicketKanban({ dataSource }: TicketKanbanProps) {
  const { authEnabled, getAuthHeaders } = useStaffAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [priority, setPriority] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [notice, setNotice] = useState("");
  const [buddyPlan, setBuddyPlan] = useState<string | null>(null);
  const [buddyLoading, setBuddyLoading] = useState(false);
  const [buddyError, setBuddyError] = useState<string | null>(null);
  const buddyRequestTicketId = useRef<string | null>(null);

  useEffect(() => {
    void dataSource.listTickets().then(setTickets);
  }, [dataSource]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter(
      (t) =>
        (priority === "All" || t.Priority === priority) &&
        (!q || [t.Id, t.Title, t.Type, t.AssigneeName].join(" ").toLowerCase().includes(q)),
    );
  }, [tickets, priority, search]);

  const cardTemplate = (props: Ticket) => {
    const overdue = isOverdue(props.DueDate);
    return (
      <div className="tk-card">
        <span className="tk-card-bar" style={{ background: PRIORITY_COLOR[props.Priority] }} aria-hidden="true" />
        <div className="tk-card-body">
          <div className="tk-card-top">
            <span className="tk-type">{TYPE_LABEL[props.Type]}</span>
            <span className="tk-card-id">{props.Id}</span>
            <span className="tk-priority" style={{ color: PRIORITY_COLOR[props.Priority] }}>
              {props.Priority}
            </span>
          </div>
          <div className="tk-card-title">{props.Title}</div>
          <div className="tk-card-foot">
            <span
              className={"tk-avatar" + (props.Assignee === "UA" ? " tk-avatar-empty" : "")}
              title={props.AssigneeName}
            >
              {props.Assignee === "UA" ? "–" : props.Assignee}
            </span>
            <span className={"tk-due" + (overdue ? " tk-due-overdue" : "")}>
              Due {formatDue(props.DueDate)}
              {overdue ? " · overdue" : ""}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const columnTemplate = (props: { headerText: string; keyField: string }) => {
    const status = props.keyField as TicketStatus;
    const count = tickets.filter((t) => t.Status === status).length;
    const limit = WIP_LIMITS[status];
    const over = limit !== undefined && count > limit;
    return (
      <div className="tk-col-header">
        <span className="tk-col-title">{props.headerText}</span>
        <span className={"tk-col-count" + (over ? " tk-over" : "")}>
          {limit !== undefined ? `${count}/${limit}` : count}
        </span>
      </div>
    );
  };

  const onCardClick = (args: CardClickEventArgs) => {
    args.cancel = true;
    setSelected(args.data as Ticket);
    setBuddyPlan(null);
    setBuddyError(null);
  };

  const askCodeBuddy = async () => {
    if (!selected) return;
    const ticketId = selected.Id;
    buddyRequestTicketId.current = ticketId;
    const api = codebuddyApiBaseUrl();
    if (!api) {
      setBuddyError("CodeBuddy API URL is not configured. Deploy the Amplify backend first.");
      return;
    }
    if (authEnabled) {
      try {
        await getAuthHeaders();
      } catch {
        setBuddyError("Sign in to use CodeBuddy.");
        return;
      }
    }
    const client = createPortalCodeBuddyClient(getAuthHeaders);
    if (!client) {
      setBuddyError("Could not create CodeBuddy client.");
      return;
    }
    setBuddyLoading(true);
    setBuddyError(null);
    setBuddyPlan(null);
    try {
      const body = [
        `Ticket ${selected.Id}.`,
        `Assignee: ${selected.AssigneeName}.`,
        selected.GitHubIssue ? `Linked GitHub issue #${selected.GitHubIssue}.` : "Not linked to a GitHub issue yet.",
      ].join(" ");
      const res = await client.advise({
        title: selected.Title,
        body,
        labels: [selected.Type, selected.Status, selected.Priority],
        type: selected.Type,
        status: selected.Status,
        priority: selected.Priority,
      });
      if (buddyRequestTicketId.current === ticketId) {
        setBuddyPlan(res.plan);
      }
    } catch (err) {
      if (buddyRequestTicketId.current === ticketId) {
        setBuddyError(err instanceof Error ? err.message : "CodeBuddy request failed");
      }
    } finally {
      if (buddyRequestTicketId.current === ticketId) {
        setBuddyLoading(false);
      }
    }
  };

  const persistChange = useCallback(
    async (changed: Ticket[]) => {
      for (const c of changed) {
        const merged = { ...(tickets.find((t) => t.Id === c.Id) as Ticket), ...c };
        await dataSource.updateTicket(merged);
      }
    },
    [dataSource, tickets],
  );

  const onActionComplete = (args: ActionEventArgs) => {
    const changed = (args.changedRecords ?? []) as Ticket[];
    if (!changed.length) return;
    setTickets((prev) =>
      prev.map((t) => {
        const c = changed.find((x) => x.Id === t.Id);
        return c ? { ...t, ...c } : t;
      }),
    );
    void persistChange(changed);
    setNotice(
      `Moved ${changed.map((c) => `${c.Id} → ${c.Status}`).join(", ")} (in-memory until GitHub sync).`,
    );
  };

  return (
    <div className="tk-board">
      <header className="tk-head">
        <div>
          <h2>Ticket board</h2>
          <p>
            Kanban view for GitHub Issues + Project (
            <a href={GITHUB_ISSUES_URL}>track work in the repo</a>
            ). Issue #9 will load cards from GitHub.
          </p>
        </div>
      </header>

      {tickets.length === 0 ? (
        <section className="tk-empty" aria-labelledby="tk-empty-title">
          <h3 id="tk-empty-title">No tickets on the board yet</h3>
          <p>
            Work is tracked as GitHub Issues in{" "}
            <a href={GITHUB_ISSUES_URL}>codeplatoon-devops/aico-transformation</a>. Epics #8–#17 are in the
            backlog; this board will populate when issue #9 connects the portal to Issues and the Project.
          </p>
          <p>
            <a className="tk-empty-cta" href={GITHUB_ISSUES_URL}>
              Open GitHub Issues
            </a>
          </p>
        </section>
      ) : null}

      <div className="tk-toolbar">
        <input
          aria-label="Search tickets"
          placeholder="Search ID, title, type…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option>All</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>

      {notice ? (
        <div role="status" className="tk-status">
          {notice}
        </div>
      ) : null}

      <KanbanComponent
        id="aico-tickets"
        keyField="Status"
        dataSource={visible as unknown as Record<string, unknown>[]}
        allowDragAndDrop
        cardSettings={{ headerField: "Id", contentField: "Title", template: cardTemplate }}
        cardClick={onCardClick}
        actionComplete={onActionComplete}
      >
        <ColumnsDirective>
          {STATUSES.map((s) => (
            <ColumnDirective
              key={s}
              headerText={s}
              keyField={s}
              template={columnTemplate}
              maxCount={WIP_LIMITS[s]}
              showItemCount
            />
          ))}
        </ColumnsDirective>
      </KanbanComponent>

      {selected ? (
        <aside className="tk-side" role="dialog" aria-label={`${selected.Id} details`}>
          <div className="tk-side-head">
            <span className="tk-card-id">{selected.Id}</span>
            <button type="button" aria-label="Close" onClick={() => setSelected(null)}>
              ×
            </button>
          </div>
          <h3>{selected.Title}</h3>
          <dl>
            <dt>Type</dt>
            <dd>{selected.Type}</dd>
            <dt>Status</dt>
            <dd>{selected.Status}</dd>
            <dt>Priority</dt>
            <dd>{selected.Priority}</dd>
            <dt>Assignee</dt>
            <dd>{selected.AssigneeName}</dd>
            <dt>Due</dt>
            <dd className={isOverdue(selected.DueDate) ? "tk-due-overdue" : undefined}>
              {formatDue(selected.DueDate)}
            </dd>
            <dt>GitHub</dt>
            <dd>
              {selected.GitHubIssue ? (
                `Issue #${selected.GitHubIssue}`
              ) : (
                <a href={GITHUB_ISSUES_URL}>Not linked yet</a>
              )}
            </dd>
          </dl>
          <div className="tk-buddy">
            <button type="button" className="tk-buddy-btn" disabled={buddyLoading} onClick={() => void askCodeBuddy()}>
              {buddyLoading ? "Asking CodeBuddy…" : "✦ Ask CodeBuddy"}
            </button>
            <p className="tk-buddy-hint">Suggested plan only — a human confirms before any GitHub change.</p>
            {buddyError ? <p className="tk-buddy-error">{buddyError}</p> : null}
            {buddyPlan ? <pre className="tk-buddy-plan">{buddyPlan}</pre> : null}
          </div>
        </aside>
      ) : null}
    </div>
  );
}