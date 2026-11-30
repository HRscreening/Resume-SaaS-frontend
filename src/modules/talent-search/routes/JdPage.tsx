import { useEffect, useState } from "react";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { downloadJdPdf, useApprove, useChat, useEditJd, useSearch, useUndoJd, useUpdateSpec } from "../api";
import { approveButton, carryJob, isSearchLocked, showViewCandidates } from "../flow";
import { staleAt, CHAT_TOO_LONG, chatPayload, chatTooLong, errorText } from "../logic";
import { ChatPanel } from "../components/ChatPanel";
import { JdDocument } from "../components/JdDocument";
import { SpecChips } from "../components/SpecChips";

const route = getRouteApi("/app-layout/talent-search/$id");

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function JdPage() {
  const { id } = route.useParams();
  const { job } = route.useSearch();
  const navigate = useNavigate();
  const search = useSearch(id);
  const chat = useChat(id);
  const approve = useApprove(id);
  const editJd = useEditJd(id);
  const undo = useUndoJd(id);
  const updateSpec = useUpdateSpec(id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [, setStaleTick] = useState(0);
  const s = search.data;

  // Re-render when a fresh in-flight search turns stale, so the lock lifts by itself.
  useEffect(() => {
    const at = staleAt(s?.status, s?.updated_at);
    if (at === null || at <= Date.now()) return;
    const timer = setTimeout(() => setStaleTick((t) => t + 1), at - Date.now());
    return () => clearTimeout(timer);
  }, [s?.status, s?.updated_at]);

  if (search.isError) {
    return (
      <div className="mx-auto max-w-xl space-y-3 p-8">
        <p className="text-sm text-red-600">{errorText(search.error)}</p>
        <Link to="/talent-search" className="text-sm font-medium text-[#C85A17]">Start a new search</Link>
      </div>
    );
  }
  if (!s) return <div className="p-8 text-sm text-[#737373]">Loading…</div>;

  const turnsLeft = s.turns_left <= 0;
  const busy = isSearchLocked(s, Date.now());
  const button = approveButton(s);
  const sendChat = async (text: string) => {
    if (chatTooLong(text, true)) {
      setChatNotice(CHAT_TOO_LONG);
      return false; // the text stays in the box so it can be shortened
    }
    setChatNotice(null);
    try {
      await chat.mutateAsync(chatPayload(text, true));
      approve.reset(); // the JD or brief may have changed since the last approve attempt
      return true;
    } catch {
      return false; // chat.error is shown and the typed text stays in the box
    }
  };
  const download = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const { blob, filename } = await downloadJdPdf(id);
      saveBlob(blob, filename);
    } catch (e) {
      setDownloadError(errorText(e));
    } finally {
      setDownloading(false);
    }
  };
  const onApprove = () => {
    approve.reset();
    approve.mutate(undefined, {
      onSuccess: () => navigate({ to: "/talent-search/$id/processing", params: { id }, search: carryJob(job) }),
    });
  };

  const docError = downloadError ?? (editJd.error ? errorText(editJd.error) : undefined) ?? (undo.error ? errorText(undo.error) : null);
  const disabledHint = busy ? "A search is running." : turnsLeft ? "You have used all chat messages for this search." : null;

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <ChatPanel
            messages={s.chat}
            pending={chat.isPending}
            disabled={busy || turnsLeft}
            disabledHint={disabledHint}
            error={chatNotice ?? (chat.error ? errorText(chat.error) : null)}
            onSend={sendChat}
          />
        </div>
        <div className="space-y-4">
          <JdDocument
            structured={s.jd_structured}
            canUndo={s.can_undo}
            busy={busy || chat.isPending || downloading || undo.isPending}
            error={docError ?? null}
            editing={editing}
            draft={draft}
            saving={editJd.isPending}
            onDraft={setDraft}
            onStartEdit={() => { editJd.reset(); setDraft(s.jd_text ?? ""); setEditing(true); }}
            onSave={() => editJd.mutate(draft, { onSuccess: () => { setEditing(false); approve.reset(); } })}
            onCancel={() => { editJd.reset(); setEditing(false); }}
            onDownload={() => void download()}
            onUndo={() => { setDownloadError(null); undo.mutate(undefined, { onSuccess: () => approve.reset() }); }}
          />
          {s.jd_structured && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-[#0F0F0F]">Search brief</h2>
              <SpecChips
                key={JSON.stringify(s.spec)}
                spec={s.spec}
                saving={updateSpec.isPending}
                searching={false}
                locked={busy}
                onSave={(spec) => updateSpec.mutate(spec, { onSuccess: () => approve.reset() })}
              />
              {updateSpec.error && <p role="alert" className="text-sm text-red-600">{errorText(updateSpec.error)}</p>}
            </section>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-[#E5E3DF] bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        {(button.reason || approve.error) && (
          <p role="alert" className="mb-2 text-sm text-[#737373]">{approve.error ? errorText(approve.error) : button.reason}</p>
        )}
        <button
          type="button"
          disabled={!button.enabled || approve.isPending || chat.isPending || editing}
          onClick={onApprove}
          className="w-full rounded-lg bg-[#C85A17] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 sm:w-auto"
        >
          {approve.isPending ? "Approving…" : button.label}
        </button>
        {showViewCandidates(s) && (
          <Link
            to="/talent-search/$id/candidates"
            params={{ id }}
            search={carryJob(job)}
            className="mt-2 inline-block text-sm font-medium text-[#C85A17] sm:ml-4 sm:mt-0"
          >
            View candidates
          </Link>
        )}
      </div>
    </div>
  );
}
