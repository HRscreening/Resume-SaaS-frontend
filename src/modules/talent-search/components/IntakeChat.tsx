import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { JdFileUpload } from "@/components/screening/new-screening/JdFileUpload";
import type { ChatMessage, ClarifyingQuestion } from "../types";

interface IntakeChatProps {
  messages: ChatMessage[];
  // The question the agent is waiting on, shown as option cards under its message.
  openQuestion: ClarifyingQuestion | null;
  pending: boolean;
  error: string | null;
  onSend: (text: string) => void;
  // Offered only before the first message; reads the file into a new search.
  onUploadJd?: (file: File) => void;
  uploading?: boolean;
}

const EMPTY_HINT = "Tell us who you are hiring, or paste a job description. For example: Senior React and Node engineers in Noida, in office, 5+ years.";

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.role === "user";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <p className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm", mine ? "bg-[#0F0F0F] text-white" : "bg-[#F5F3EE] text-[#0F0F0F]")}>
        {message.text}
      </p>
    </div>
  );
}

export function IntakeChat({ messages, openQuestion, pending, error, onSend, onUploadJd, uploading = false }: IntakeChatProps) {
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, pending]);

  const send = (text: string) => {
    const value = text.trim();
    if (!value || pending) return;
    onSend(value);
    setDraft("");
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#E5E3DF] bg-white">
      <div ref={listRef} className="space-y-3 overflow-y-auto px-4 py-4" style={{ minHeight: 160, maxHeight: 420 }}>
        {messages.length === 0 && !pending && <p className="text-sm text-[#737373]">{EMPTY_HINT}</p>}
        {messages.map((m, i) => <Bubble key={i} message={m} />)}
        {openQuestion && !pending && (
          <div className="grid gap-2 sm:grid-cols-2">
            {openQuestion.options.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => send(option.label)}
                className="rounded-xl border border-[#E5E3DF] bg-white px-4 py-3 text-left transition-colors hover:border-[#C85A17]"
              >
                <span className="block text-sm font-medium text-[#0F0F0F]">{option.label}</span>
                {option.description && <span className="mt-0.5 block text-xs text-[#737373]">{option.description}</span>}
              </button>
            ))}
          </div>
        )}
        {pending && <p className="text-sm text-[#737373]">Thinking…</p>}
      </div>

      {onUploadJd && messages.length === 0 && (
        <div className="border-t border-[#EEECE8] px-4 py-3">
          <JdFileUpload
            file={file}
            extractedText={file ? file.name : ""}
            extracting={uploading}
            onSelect={(f) => { setFile(f); onUploadJd(f); }}
            onRemove={() => setFile(null)}
          />
        </div>
      )}

      {error && <p className="px-4 pb-2 text-sm text-red-600">{error}</p>}
      <form
        className="flex items-end gap-2 border-t border-[#EEECE8] p-3"
        onSubmit={(e) => { e.preventDefault(); send(draft); }}
      >
        <textarea
          id="intake-message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(draft); } }}
          rows={2}
          placeholder={openQuestion ? "Pick an option above, or type your own answer" : "Describe the role, or answer the question"}
          className="flex-1 resize-none rounded-xl border border-[#E5E3DF] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C85A17]/30"
        />
        <button type="submit" disabled={pending || draft.trim().length === 0} className="rounded-lg bg-[#0F0F0F] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
          Send
        </button>
      </form>
    </div>
  );
}
