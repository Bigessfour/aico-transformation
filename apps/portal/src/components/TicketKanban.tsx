import { useCallback, useEffect, useMemo, useState } from "react";
import { ButtonComponent } from "@syncfusion/ej2-react-buttons";
import {
  KanbanComponent,
  ColumnsDirective,
  ColumnDirective,
} from "@syncfusion/ej2-react-kanban";
import type {
  ActionEventArgs,
  CardClickEventArgs,
  CardRenderedEventArgs,
  DialogEventArgs,
} from "@syncfusion/ej2-react-kanban";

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
  High: "var(--ux-priority-high)",
  Medium: "var(--ux-priority-medium)",
  Low: "var(--ux-priority-low)",
};

const PRIORITY_TEXT_COLOR: Record<Ticket["Priority"], string> = {
  High: "var(--ux-priority-high-text)",
  Medium: "var(--ux-priority-medium-text)",
  Low: "var(--ux-priority-low-text)",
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
      <div
        className="tk-card"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            setSelected(tickets.find((t) => t.Id === props.Id) ?? props);
          }
        }}
      >
        <span className="tk-card-bar" style={{ background: PRIORITY_COLOR[props.Priority] }} aria-hidden="true" />
        <div className="tk-card-body">
          <div className="tk-card-top">
            <span className="tk-type">{TYPE_LABEL[props.Type]}</span>
            <span className="tk-card-id">{props.Id}</span>
            <span className="tk-priority" style={{ color: PRIORITY_TEXT_COLOR[props.Priority] }}>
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

  const tooltipTemplate = (props: Ticket) => (
    <div className="tk-tooltip">
      <strong>{props.Id} · {props.Title}</strong>
      <div>{props.Type} · {props.Priority} priority</div>
      <div>Assignee: {props.AssigneeName || "Unassigned"}</div>
      <div>Due: {formatDue(props.DueDate)}{isOverdue(props.DueDate) ? " (overdue)" : ""}</div>
    </div>
  );

  const onCardRendered = (args: CardRenderedEventArgs) => {
    const card = tickets.find((t) => t.Id === args.data?.Id);
    if (!card) return;
    const element = args.element as HTMLElement;
    element.setAttribute("tabindex", "0");
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", [card.Id, card.Title, card.Status, card.Priority + " priority"].join(", "));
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

  const openTicketFromKanban = (data: Record<string, unknown> | undefined, edit: boolean) => {
    const ticket = tickets.find((t) => t.Id === data?.Id);
    if (!ticket) return false;
    if (edit) {
      setEditing(ticket);
      setDraftTitle(ticket.Title);
      setDraftNote("");
      setSelected(ticket);
      setEditorOpen(true);
    } else {
      setSelected(ticket);
    }
    return true;
  };

  const onCardDoubleClick = (args: CardClickEventArgs) => {
    args.cancel = true;
    openTicketFromKanban(args.data as Record<string, unknown>, true);
  };

  // Use the portal's ticket editor instead of a second, built-in editing dialog.
  const onDialogOpen = (args: DialogEventArgs) => {
    args.cancel = true;
    if (!openTicketFromKanban(args.data, true)) {
      setEditing(null);
      setDraftTitle("");
      setDraftNote("");
      setEditorOpen(true);
    }
  };

  const onActionBegin = (args: ActionEventArgs) => {
    const changed = (args.changedRecords ?? []) as Ticket[];
    for (const c of changed) {
      if (!c.Status || !STATUSES.includes(c.Status)) continue;
      const current = tickets.find((t) => t.Id === c.Id);
      if (!current || current.Status === c.Status) continue;
      const limit = WIP_LIMITS[c.Status];
      if (limit !== undefined && tickets.filter((t) => t.Status === c.Status).length >= limit) {
        setNotice([c.Status, "is at its WIP limit of", String(limit) + ".", "Finish or move another ticket first."].join(" "));
        (args as ActionEventArgs & { cancel?: boolean }).cancel = true;
        return;
      }
    }
  };

  const onActionFailure = () => {
    setNotice("The board couldn't complete that action. Try again.");
  };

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

  useEffect(() => {
    if (!editorOpen && !selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Let the Inline AI Assist popup handle its own Escape first.
      const target = event.target as HTMLElement | null;
      if (target?.closest(".tk-inline-ai-wrap, .e-inline-ai")) return;
      if (editorOpen) setEditorOpen(false);
      else setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editorOpen, selected]);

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
            <>
              <span className="tk-filter-count" role="status">
                {visible.length} of {tickets.length} shown
              </span>
              <ButtonComponent
                cssClass="e-flat e-small"
                content="Clear filters"
                onClick={() => {
                  setSearch("");
                  setPriority("All");
                }}
              />
            </>
          ) : null}
        </div>

        {notice ? (
          <div role="status" className="tk-status">
            {notice}
          </div>
        ) : null}

        <div
          className="tk-kanban"
          role="region"
          aria-label="Ticket Kanban board"
          aria-describedby="tk-keyboard-help"
        >
        <p id="tk-keyboard-help" className="tk-sr-only">
          Use Tab to move through tickets. Press Enter to view a ticket.
        </p>
        <KanbanComponent
          id="aico-tickets"
          cssClass="tk-kanban-control"
          keyField="Status"
          width="100%"
          height="auto"
          cardHeight="auto"
          dataSource={visible as unknown as Record<string, unknown>[]}
          allowDragAndDrop
          allowColumnDragAndDrop={false}
          allowKeyboard
          enableHtmlSanitizer
          showEmptyColumn
          constraintType="Column"
          cardSettings={{
            headerField: "Id",
            contentField: "Title",
            template: cardTemplate,
            selectionType: "Single",
            showHeader: false,
          }}
          enableTooltip
          tooltipTemplate={tooltipTemplate}
          dialogSettings={{
            model: {
              isModal: true,
              closeOnEscape: true,
              showCloseIcon: true,
              width: "560px",
            },
          }}
          cardClick={onCardClick}
          cardDoubleClick={onCardDoubleClick}
          dialogOpen={onDialogOpen}
          cardRendered={onCardRendered}
          actionBegin={onActionBegin}
          actionComplete={onActionComplete}
          actionFailure={onActionFailure}
        >
          <ColumnsDirective>
            {STATUSES.map((s) => (
              <ColumnDirective
                key={s}
                headerText={s}
                keyField={s}
                template={columnTemplate}
                minCount={0}
                maxCount={WIP_LIMITS[s]}
                showItemCount={false}
                showAddButton={false}
                allowDrag
                allowDrop
              />
            ))}
          </ColumnsDirective>
        </KanbanComponent>
        </div>

        {selected ? (
          <aside className="tk-side" role="dialog" aria-modal="true" aria-label={`${selected.Id} details`}>
            <div className="tk-side-head">
              <span className="tk-card-id">{selected.Id}</span>
              <button type="button" aria-label="Close ticket details" onClick={() => setSelected(null)}>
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
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && draftTitle.trim()) {
                    e.preventDefault();
                    void saveTicketForm();
                  }
                }}
                maxLength={500}
                required
                autoFocus
              />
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