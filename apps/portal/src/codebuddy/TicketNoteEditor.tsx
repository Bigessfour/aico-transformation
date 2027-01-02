import { useRef, useState } from "react";
import { InlineAIAssistComponent } from "@syncfusion/ej2-react-interactive-chat";
import type { InlinePromptRequestEventArgs } from "@syncfusion/ej2-interactive-chat";
import { codeBuddyErrorMessage } from "@aico/codebuddy";
import { createPortalCodeBuddyClient } from "./client";

export interface TicketNoteEditorProps {
  value: string;
  onChange: (next: string) => void;
  getAuthHeaders: () => Promise<Record<string, string>>;
  authEnabled: boolean;
  disabled?: boolean;
}

export default function TicketNoteEditor({
  value,
  onChange,
  getAuthHeaders,
  authEnabled,
  disabled,
}: TicketNoteEditorProps) {
  const inlineRef = useRef<InlineAIAssistComponent>(null);
  const [busy, setBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastArgs = useRef<string>("");
  const busyRef = useRef(false);

  const runRewrite = async (args?: InlinePromptRequestEventArgs | { prompt?: string; cancel?: boolean }) => {
    if (args?.cancel) return;
    if (busyRef.current) {
      if (args) args.cancel = true;
      return;
    }
    setError(null);
    lastArgs.current = args?.prompt?.trim() ?? "";
    const api = createPortalCodeBuddyClient(getAuthHeaders);
    if (!api) {
      inlineRef.current?.addResponse("CodeBuddy API is not configured.");
      return;
    }
    if (authEnabled) {
      try {
        await getAuthHeaders();
      } catch {
        inlineRef.current?.addResponse("Sign in to use Inline AI Assist.");
        return;
      }
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const rough = value.trim() || args?.prompt?.trim() || "";
      if (!rough) {
        inlineRef.current?.addResponse("Add a rough note first, then run Inline AI Assist.");
        return;
      }
      const instruction = args?.prompt?.trim();
      const body =
        instruction && instruction !== rough
          ? rough + "\n\nRewriting instruction:\n" + instruction
          : rough;
      const res = await api.advise({
        title: "Ticket note",
        body,
        intent: "user-story",
      });
      if (!res.plan.trim()) {
        throw new Error("Empty response");
      }
      setAiPreview(res.plan);
      inlineRef.current?.addResponse(res.plan, true);
    } catch (err) {
      const message = codeBuddyErrorMessage(err);
      setError(message);
      inlineRef.current?.addResponse(message, true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="tk-note-editor">
      <div className="tk-note-header">
        <label htmlFor="tk-note-field">Description / notes</label>
        <button
          type="button"
          className="tk-inline-open"
          disabled={disabled || busy}
          onClick={() => inlineRef.current?.showPopup()}
        >
          <span aria-hidden="true">✦</span> AI Assist
        </button>
      </div>
      <div id="tk-note-field-host" className="tk-note-host">
        <textarea
          id="tk-note-field"
          rows={5}
          maxLength={7000}
          value={value}
          disabled={disabled || busy}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Rough idea — use ✦ AI Assist to turn it into a user story with acceptance criteria"
        />
      </div>
      <div className="tk-inline-ai-wrap">
        <InlineAIAssistComponent
          ref={inlineRef}
          cssClass="tk-inline-ai"
          relateTo="#tk-note-field-host"
          locale="en-US"
          placeholder="Describe how CodeBuddy should rewrite this note…"
          popupWidth="min(420px, 85vw)"
          popupHeight="auto"
          zIndex={1200}
          speechToTextSettings={{ enable: false }}
          promptRequest={(args) => void runRewrite(args)}
          commandSettings={{
            commands: [
              {
                id: "user-story",
                label: "User story + AC",
                prompt: "Rewrite the selected note into a user story with acceptance criteria.",
                tooltip: "Turn this note into a user story with acceptance criteria",
              },
              {
                id: "shorten",
                label: "Shorten",
                prompt: "Rewrite this note to be shorter while keeping the key information.",
                tooltip: "Make the note more concise",
              },
              {
                id: "acceptance",
                label: "Acceptance criteria",
                prompt: "Write a checklist of clear, testable acceptance criteria for this note.",
                tooltip: "Draft testable acceptance criteria",
              },
            ],
          }}
        />
        {busy ? (
          <p className="tk-inline-status" role="status">CodeBuddy is rewriting the note…</p>
        ) : null}
        {error ? (
          <div className="tk-inline-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="tk-inline-accept"
              disabled={busy}
              onClick={() => void runRewrite({ prompt: lastArgs.current })}
            >
              Retry
            </button>
          </div>
        ) : null}
        {aiPreview ? (
          <div className="tk-inline-preview" role="status">
            <pre>{aiPreview}</pre>
            <button
              type="button"
              className="tk-inline-accept"
              disabled={busy}
              onClick={() => {
                onChange(aiPreview);
                setAiPreview(null);
                setError(null);
              }}
            >
              Accept
            </button>
            <button type="button" className="tk-inline-discard" disabled={busy} onClick={() => setAiPreview(null)}>
              Discard
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}