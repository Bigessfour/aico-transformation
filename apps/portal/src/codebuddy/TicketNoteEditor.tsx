import { useRef, useState } from "react";
import { InlineAIAssistComponent } from "@syncfusion/ej2-react-interactive-chat";
import type { InlinePromptRequestEventArgs } from "@syncfusion/ej2-interactive-chat";
import { createPortalCodeBuddyClient } from "./client";
import "@syncfusion/ej2-tailwind3-theme/styles/inline-ai-assist/index.css";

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

  const runRewrite = async (args?: InlinePromptRequestEventArgs) => {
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
    setBusy(true);
    try {
      const rough = value.trim() || args?.prompt?.trim() || "";
      if (!rough) {
        inlineRef.current?.addResponse("Add a rough note first, then run Inline AI Assist.");
        return;
      }
      const res = await api.advise({
        title: "Ticket note",
        body: rough,
        intent: "user-story",
      });
      setAiPreview(res.plan);
      inlineRef.current?.addResponse(res.plan, true);
    } catch (err) {
      inlineRef.current?.addResponse(err instanceof Error ? err.message : "Request failed.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tk-note-editor">
      <label htmlFor="tk-note-field">Description / notes</label>
      <div id="tk-note-field-host" className="tk-note-host">
        <textarea
          id="tk-note-field"
          rows={5}
          value={value}
          disabled={disabled || busy}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Rough idea — use Inline AI Assist to turn it into a user story with acceptance criteria"
        />
      </div>
      <div className="tk-inline-ai-wrap">
        <InlineAIAssistComponent
          ref={inlineRef}
          relateTo="#tk-note-field-host"
          promptRequest={(args) => void runRewrite(args)}
          commandSettings={{
            commands: [
              {
                id: "user-story",
                label: "User story + AC",
                prompt: "Rewrite the selected note into a user story with acceptance criteria.",
              },
            ],
          }}
        />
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