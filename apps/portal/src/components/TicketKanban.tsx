import { useCallback, useEffect, useMemo, useState } from "react";
import { ButtonComponent } from "@syncfusion/ej2-react-buttons";
import {
  KanbanComponent,
  ColumnsDirective,
  ColumnDirective,
} from "@syncfusion/ej2-react-kanban";
import type { ActionEventArgs, CardClickEventArgs } from "@syncfusion/ej2-react-kanban";
import "@syncfusion/ej2-tailwind3-theme/styles/kanban/index.css";

import type { BoardActionProposal } from "@aico/codebuddy";
import CodeBuddyAssistPanel from "../codebuddy/CodeBuddyAssistPanel";
import { applyBoardAction } from "../codebuddy/boardActions";
import TicketNoteEditor from "../codebuddy/TicketNoteEditor";
import { useStaffAuth } from "../auth/StaffAuthContext";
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
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [editing, setEditing] = useState<Ticket | null>(null);
  const [assistOpen, setAssistOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("aico.codebuddy.open") !== "false";
    } catch {
      return true;
    }
  });

  const toggleAssist = () => {
    setAssistOpen((open) => {
      try {
        window.localStorage.setItem("aico.codebuddy.open", String(!open));
      } catch {
        /* storage unavailable: keep the choice for this visit only */
      }
      return !open;
    });
  };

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
              {formatDue(props.DueDate)}
              {overdue ? <span className="tk-overdue-tag"> · overdue</span> : null}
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
    setNotice(`Moved ${changed.map((c) => `${c.Id} → ${c.Status}`).join(", ")} (local persist).`);
  };

  const onApplyBoardAction = useCallback(
    (action: BoardActionProposal) => {
      setTickets((prev) => {
        const next = applyBoardAction(prev, action);
        void (async () => {
          for (const t of next) {
            if (!prev.find((p) => p.Id === t.Id)) {
              await dataSource.createTicket?.(t);
            } else if (prev.find((p) => p.Id === t.Id && p.Status !== t.Status)) {
              await dataSource.updateTicket(t);
            }
          }
        })();
        setNotice(`Applied approved action: ${action.summary}`);
        return next;
      });
    },
    [dataSource],
  );

  const openCreate = () => {
    setEditing(null);
    setDraftTitle("");
    setDraftNote("");
    setEditorOpen(true);
  };

  const openEdit = (ticket: Ticket) => {
    setEditing(ticket);
    setDraftTitle(ticket.Title);
    setDraftNote("");
    setEditorOpen(true);
  };

  const saveTicketForm = async () => {
    if (!draftTitle.trim()) return;
    if (editing) {
      const updated = { ...editing, Title: draftTitle.trim() };
      setTickets((prev) => prev.map((t) => (t.Id === editing.Id ? updated : t)));
      await dataSource.updateTicket(updated);
      setSelected(updated);
      setNotice(`Updated ${editing.Id} title (local persist).`);
    } else {
      const next = applyBoardAction(tickets, {
        id: "local-create",
        type: "create_ticket",
        summary: draftTitle,
        payload: {
          title: draftTitle.trim(),
          type: "Story",
          status: "Triage",
          priority: "Medium",
          body: draftNote,
        },
      });
      setTickets(next);
      const created = next[next.length - 1];
      if (created && dataSource.createTicket) {
        await dataSource.createTicket(created);
      }
      setNotice(`Created ${created?.Id ?? "ticket"} (local persist).`);
    }
    setEditorOpen(false);
  };

  return (
    <div className={"tk-layout" + (assistOpen ? "" : " tk-assist-collapsed")}>
      <div className="tk-board">
        <header className="tk-head">
          <div className="tk-head-text">
            <h2>Ticket board</h2>
            <p>
              {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"} · synced with{" "}
              <a href={GITHUB_ISSUES_URL}>GitHub Issues</a> once #9 lands
            </p>
          </div>
          <div className="tk-head-actions">
            <ButtonComponent
              cssClass="e-primary tk-btn-lg"
              iconCss="e-icons e-plus"
              content="New ticket"
              onClick={openCreate}
            />
            <ButtonComponent
              cssClass={"e-outline tk-btn-lg tk-assist-toggle" + (assistOpen ? " e-active" : "")}
              content={assistOpen ? "Hide CodeBuddy" : "CodeBuddy"}
              aria-pressed={assistOpen ? "true" : "false"}
              aria-controls="aico-codebuddy-panel"
              onClick={toggleAssist}
            />
          </div>
        </header>

      {tickets.length === 0 ? (
        <section className="tk-empty" aria-labelledby="tk-empty-title">
          <span className="tk-empty-icon" aria-hidden="true">▦</span>
          <h3 id="tk-empty-title">No tickets on the board yet</h3>
          <p>
            Use <strong>New ticket</strong> above, or ask CodeBuddy to draft one. Cards will load from{" "}
            <a href={GITHUB_ISSUES_URL}>GitHub Issues</a> when #9 connects the portal.
          </p>
          <a className="tk-empty-link" href={GITHUB_ISSUES_URL}>
            Open GitHub Issues
          </a>
        </section>
      ) : null}

        <div className="tk-toolbar" role="group" aria-label="Find tickets">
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
          {search || priority !== "All" ? (
            <span className="tk-filter-count">
              {visible.length} of {tickets.length} shown
            </span>
          ) : null}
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
          <aside className="tk-side" role="dialog" aria-modal="true" aria-label={`${selected.Id} details`}>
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
            <button type="button" className="tk-buddy-btn" onClick={() => openEdit(selected)}>
              Edit title / notes
            </button>
          </aside>
        ) : null}

        {editorOpen ? (
          <aside className="tk-modal" role="dialog" aria-modal="true" aria-labelledby="tk-modal-title">
            <h3 id="tk-modal-title">{editing ? `Edit ${editing.Id}` : "New ticket"}</h3>
            <label>
              Title
              <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
            </label>
            <TicketNoteEditor
              value={draftNote}
              onChange={setDraftNote}
              getAuthHeaders={getAuthHeaders}
              authEnabled={authEnabled}
            />
            <div className="tk-modal-actions">
              <ButtonComponent cssClass="e-outline" content="Cancel" onClick={() => setEditorOpen(false)} />
              <ButtonComponent
                cssClass="e-primary"
                content={editing ? "Save changes" : "Create ticket"}
                disabled={!draftTitle.trim()}
                onClick={() => void saveTicketForm()}
              />
            </div>
          </aside>
        ) : null}
      </div>

      <div id="aico-codebuddy-panel" className="tk-assist-slot" hidden={!assistOpen}>
        <CodeBuddyAssistPanel
          selectedTicket={selected}
          getAuthHeaders={getAuthHeaders}
          authEnabled={authEnabled}
          onApplyBoardAction={onApplyBoardAction}
          onCollapse={toggleAssist}
        />
      </div>
    </div>
  );
}