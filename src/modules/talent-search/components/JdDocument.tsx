import { Download, Pencil, Undo2 } from "lucide-react";
import { jdHeaderLine, orderedSections } from "../flow";
import type { TemplatedJD } from "../types";

export const JD_EMPTY_COPY = "Your JD will appear here once the role is clear.";

interface JdDocumentProps {
  structured: TemplatedJD | null;
  canUndo: boolean;
  busy: boolean; // a chat turn, download or undo is in flight
  error: string | null;
  editing: boolean;
  draft: string;
  saving: boolean;
  onDraft: (text: string) => void;
  onStartEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDownload: () => void;
  onUndo: () => void;
}

const ACTION = "inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-[#0F0F0F] disabled:opacity-40";

export function JdDocument(props: JdDocumentProps) {
  const { structured, canUndo, busy, error, editing, draft, saving, onDraft, onStartEdit, onSave, onCancel, onDownload, onUndo } = props;

  if (!structured && !editing) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-[#D4D4D4] bg-[#FAFAF8] p-8">
        <p className="text-center text-sm text-[#737373]">{JD_EMPTY_COPY}</p>
      </div>
    );
  }

  const header = structured ? jdHeaderLine(structured) : "";
  return (
    <article className="space-y-5 rounded-2xl border border-[#E5E3DF] bg-white p-6">
      <header className="space-y-1">
        {structured && <h2 className="text-xl font-semibold text-[#0F0F0F]">{structured.job_title}</h2>}
        {header && <p className="text-sm text-[#737373]">{header}</p>}
      </header>

      <div className="flex flex-wrap gap-2">
        {!editing && (
          <>
            <button type="button" className={ACTION} disabled={busy} onClick={onDownload}><Download size={14} />Download PDF</button>
            <button type="button" className={ACTION} disabled={busy} onClick={onStartEdit}><Pencil size={14} />Edit text</button>
          </>
        )}
        {canUndo && !editing && (
          <button type="button" className={ACTION} disabled={busy} onClick={onUndo}><Undo2 size={14} />Undo last change</button>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {editing ? (
        <div className="space-y-3">
          <textarea
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            rows={18}
            className="w-full rounded-xl border border-[#E5E3DF] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C85A17]/30"
          />
          <div className="flex gap-2">
            <button type="button" disabled={saving || draft.trim() === ""} onClick={onSave} className="rounded-lg bg-[#C85A17] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" disabled={saving} onClick={onCancel} className={ACTION}>Cancel</button>
          </div>
        </div>
      ) : (
        orderedSections(structured).map((section) => (
          <section key={section.order} className="space-y-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-[#737373]">{section.title}</h3>
            {section.description && <p className="whitespace-pre-wrap text-sm text-[#0F0F0F]">{section.description}</p>}
            {section.bullets.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#0F0F0F]">
                {section.bullets.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            )}
          </section>
        ))
      )}
    </article>
  );
}
