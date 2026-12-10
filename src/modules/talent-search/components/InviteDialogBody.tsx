import type { ReactNode, RefObject } from "react";
import { MERGE_VARS } from "../outreach";
import type { OutreachStep } from "../types";

const STEP_TIMING = ["Immediately", "After 2 days", "After 3 days"];
const FIELD = "w-full rounded-md border border-[#E5E3DF] bg-white px-3 py-2 text-sm focus:border-[#0F0F0F] focus:outline-none";
const BTN = "h-9 rounded-md border border-[#E5E3DF] px-4 text-sm font-medium disabled:opacity-50";

export interface InvitePreviewState {
  html: string | null;
  loading: boolean;
  error: string | null;
}

export interface InviteDialogBodyProps {
  steps: OutreachStep[];
  selected: number;
  onSelect: (index: number) => void;
  onChange: (index: number, patch: Partial<OutreachStep>) => void;
  onInsertVar: (name: string) => void;
  bodyRef: RefObject<HTMLTextAreaElement | null>;
  senderControl: ReactNode;
  showConnect: boolean;
  hasSender: boolean;
  validationError: string | null;
  serverError: string | null;
  preview: InvitePreviewState;
  onPreview: () => void;
  onCancel: () => void;
  onStart: () => void;
  starting: boolean;
}

export function InviteDialogBody(p: InviteDialogBodyProps) {
  const step = p.steps[p.selected];
  const canStart = p.hasSender && !p.validationError && !p.starting;
  return (
    <div className="space-y-4">
      {p.showConnect ? (
        <p className="text-sm text-[#404040]">
          Connect Gmail to send from your own address.{" "}
          <a href="/settings?tab=integrations" className="font-medium underline underline-offset-2">
            Connect in Settings
          </a>
        </p>
      ) : p.senderControl}

      <div className="grid gap-4 md:grid-cols-[180px_1fr]">
        <ul className="space-y-1" aria-label="Sequence steps">
          {p.steps.map((s, i) => (
            <li key={i}>
              <button
                type="button" aria-pressed={i === p.selected} onClick={() => p.onSelect(i)}
                className={`w-full rounded-md px-3 py-2 text-left text-sm ${i === p.selected ? "bg-[#0F0F0F] text-white" : "bg-[#FAFAF8]"}`}
              >
                <span className="block font-medium">Email {i + 1}</span>
                <span className="block text-xs opacity-80">{STEP_TIMING[i]}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#404040]" htmlFor="invite-subject">Subject</label>
          <input
            id="invite-subject" value={step.subject} className={FIELD}
            onChange={(e) => p.onChange(p.selected, { subject: e.target.value })}
          />
          <label className="block text-xs font-medium text-[#404040]" htmlFor="invite-body">Message</label>
          <textarea
            id="invite-body" ref={p.bodyRef} rows={9} value={step.body} className={FIELD}
            onChange={(e) => p.onChange(p.selected, { body: e.target.value })}
          />
          <div className="flex flex-wrap gap-1" aria-label="Merge fields">
            {MERGE_VARS.map((name) => (
              <button
                key={name} type="button" onClick={() => p.onInsertVar(name)}
                className="rounded-full border border-[#E5E3DF] bg-white px-2 py-0.5 text-xs"
              >
                {`{{${name}}}`}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#737373]">
            A short line on why they are getting this email and an unsubscribe link are added to every email.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <button type="button" disabled={p.preview.loading || !!p.validationError} onClick={p.onPreview} className={BTN}>
          {p.preview.loading ? "Loading preview…" : "Preview"}
        </button>
        {p.preview.error && <p role="alert" className="text-sm text-red-600">{p.preview.error}</p>}
        {p.preview.html !== null && (
          <iframe title="Email preview" sandbox="" srcDoc={p.preview.html} className="h-72 w-full rounded-md border border-[#E5E3DF] bg-white" />
        )}
      </div>

      {p.validationError && <p role="alert" className="text-sm text-red-600">{p.validationError}</p>}
      {p.serverError && <p role="alert" className="text-sm text-red-600">{p.serverError}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={p.onCancel} disabled={p.starting} className={BTN}>Cancel</button>
        <button
          type="button" disabled={!canStart} onClick={p.onStart}
          className="h-9 rounded-md bg-[#0F0F0F] px-4 text-sm font-medium text-white disabled:opacity-50"
        >Start sequence</button>
      </div>
    </div>
  );
}
