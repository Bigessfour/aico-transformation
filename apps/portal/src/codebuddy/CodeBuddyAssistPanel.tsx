import { useCallback, useMemo, useRef } from "react";
import { AIAssistViewComponent } from "@syncfusion/ej2-react-interactive-chat";
import type { PromptRequestEventArgs } from "@syncfusion/ej2-interactive-chat";
import {
  boardActionServerName,
  boardActionToolName,
  type BoardActionProposal,
} from "@aico/codebuddy";
import { createPortalCodeBuddyClient } from "./client";
import { streamTextToWriter } from "./streamPlan";
import type { Ticket } from "../tickets/types";
import "./CodeBuddyAssistPanel.css";
import "@syncfusion/ej2-tailwind3-theme/styles/ai-assistview/index.css";

export interface CodeBuddyAssistPanelProps {
  selectedTicket: Ticket | null;
  getAuthHeaders: () => Promise<Record<string, string>>;
  authEnabled: boolean;
  onApplyBoardAction: (action: BoardActionProposal) => void;
  onCollapse?: () => void;
}

const SUGGESTIONS = [
  "Propose next steps for the selected ticket without changing GitHub.",
  "Summarize WIP limits and what is blocked on the board.",
];

export default function CodeBuddyAssistPanel({
  selectedTicket,
  getAuthHeaders,
  authEnabled,
  onApplyBoardAction,
  onCollapse,
}: CodeBuddyAssistPanelProps) {
  const assistRef = useRef<AIAssistViewComponent>(null);

  const contextPrefix = useMemo(() => {
    if (!selectedTicket) {
      return "No ticket selected. Answer about the overall Kanban board.";
    }
    return `Selected ticket ${selectedTicket.Id}: ${selectedTicket.Title} (${selectedTicket.Status}, ${selectedTicket.Priority}).`;
  }, [selectedTicket]);

  const onPromptRequest = useCallback(
    async (args: PromptRequestEventArgs) => {
      if (args.cancel) return;
      const writer = args.responseWriter;
      const api = createPortalCodeBuddyClient(getAuthHeaders);
      if (!api) {
        writer?.addPromptResponse(
          "CodeBuddy API URL is not configured. Set VITE_CODEBUDDY_API_URL after the CDK backend is deployed.",
          true,
        );
        return;
      }
      if (authEnabled) {
        try {
          await getAuthHeaders();
        } catch {
          writer?.addPromptResponse("Sign in with staff credentials to use CodeBuddy.", true);
          return;
        }
      }

      const userPrompt = args.prompt?.trim() ?? "";
      const body = `${contextPrefix}\n\nStaff message:\n${userPrompt}`;
      try {
        const res = await api.advise({
          title: selectedTicket?.Title ?? "Portal Kanban",
          body,
          labels: selectedTicket
            ? [selectedTicket.Type, selectedTicket.Status, selectedTicket.Priority]
            : ["Kanban"],
          type: selectedTicket?.Type,
          status: selectedTicket?.Status,
          priority: selectedTicket?.Priority,
          intent: "chat",
          messages: args.messages?.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
          })),
          stream: true,
        });

        if (writer && res.plan) {
          await streamTextToWriter(res.plan, (delta) => writer.appendResponseText(delta));
          writer.addPromptResponse(res.plan, true);
        }

        const actions = res.actions ?? [];
        if (writer && actions.length) {
          for (const action of actions) {
            const server = boardActionServerName(action.type);
            const tool = boardActionToolName(action.type);
            const toolCallId = await writer.addToolCall(
              {
                server,
                tool,
                args: { ...action.payload, summary: action.summary },
                untrusted: true,
              },
              true,
            );
            const decision = await writer.requestToolApproval({
              toolCallId,
              server,
              tool,
              args: action.payload,
            });
            const approved =
              decision.decision === "allow_once" || decision.decision === "always_allow";
            if (approved) {
              onApplyBoardAction(action);
              writer.updateToolCall(toolCallId, { status: "completed", result: "Applied in portal (simulated persist)." });
            } else {
              writer.updateToolCall(toolCallId, { status: "error", error: decision.reason || "Rejected by staff." });
            }
          }
        }
      } catch (err) {
        writer?.addPromptResponse(
          err instanceof Error ? err.message : "CodeBuddy request failed.",
          true,
        );
      }
    },
    [authEnabled, contextPrefix, getAuthHeaders, onApplyBoardAction, selectedTicket],
  );

  return (
    <aside className="cb-assist-panel" aria-label="CodeBuddy assist">
      <header className="cb-assist-head">
        <div className="cb-assist-title">
          <h3>
            <span className="cb-assist-mark" aria-hidden="true">✦</span> CodeBuddy
          </h3>
          {onCollapse ? (
            <button
              type="button"
              className="cb-assist-collapse"
              aria-label="Collapse CodeBuddy panel"
              title="Collapse CodeBuddy panel"
              onClick={onCollapse}
            >
              ›
            </button>
          ) : null}
        </div>
        <p className="cb-assist-context">
          {selectedTicket ? (
            <>
              Working on <strong>{selectedTicket.Id}</strong> · {selectedTicket.Title}
            </>
          ) : (
            "Working on the whole board"
          )}
        </p>
        <p className="cb-assist-note">Suggests plans only; board changes wait for your approval.</p>
      </header>
      <AIAssistViewComponent
        ref={assistRef}
        id="aico-codebuddy-assist"
        height="calc(100vh - 12rem)"
        promptRequest={onPromptRequest}
        promptSuggestions={SUGGESTIONS}
        promptPlaceholder="Ask about triage, WIP, or the selected ticket…"
      />
    </aside>
  );
}