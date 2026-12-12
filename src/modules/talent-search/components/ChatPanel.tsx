import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ChatMessage, ClarifyingQuestion } from "../types";

interface ChatPanelProps {
  messages: ChatMessage[];
  pending: boolean;
  disabled: boolean; // a search is running or no chat turns are left
  disabledHint: string | null;
  error: string | null;
  // Resolves true when the turn was accepted; the draft is kept otherwise so it can be resent.
  onSend: (text: string) => Promise<boolean>;
}

export function openQuestionOf(messages: ChatMessage[]): ClarifyingQuestion | null {
  const last = messages[messages.length - 1];
  return last && last.role === "agent" ? last.question ?? null : null;
}

function Bubble({ message }: { message: ChatMessage }) {
  if (message.off_topic) {
    return <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{message.text}</p>;
  }
  const mine = message.role === "user";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <p className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm", mine ? "bg-[#0F0F0F] text-white" : "bg-[#F5F3EE] text-[#0F0F0F]")}>
        {message.text}
      </p>
    </div>
  );
}

export function ChatPanel({ messages, pending, disabled, disabledHint, error, onSend }: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const question = pending ? null : openQuestionOf(messages);
  const locked = pending || disabled;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, pending]);

  const send = async (text: string) => {
    const value = text.trim();
    if (!value || locked) return;
    if (await onSend(value)) setDraft("");
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#E5E3DF] bg-white">
      <div ref={listRef} className="space-y-3 overflow-y-auto px-4 py-4" style={{ minHeight: 200, maxHeight: 520 }}>
        {messages.map((m, i) => <Bubble key={i} message={m} />)}
        {question && (
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={locked}
                onClick={() => void send(option.label)}
                className="rounded-xl border border-[#E5E3DF] bg-white px-4 py-3 text-left transition-colors hover:border-[#C85A17] disabled:opacity-50"
              >
                <span className="block text-sm font-medium text-[#0F0F0F]">{option.label}</span>
                {option.description && <span className="mt-0.5 block text-xs text-[#737373]">{option.description}</span>}
              </button>
            ))}
          </div>
        )}
        {pending && <p className="text-sm text-[#737373]">Writing your JD...</p>}
      </div>
      {error && <p role="alert" className="px-4 pb-2 text-sm text-red-600">{error}</p>}
      {disabledHint && <p className="px-4 pb-2 text-xs text-[#737373]">{disabledHint}</p>}
      <form className="flex items-end gap-2 border-t border-[#EEECE8] p-3" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <textarea
          value={draft}
          disabled={locked}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }}
          rows={2}
          placeholder={question ? "Pick an option above, or type your own answer" : "Answer, or ask for a change to the JD"}
          className="flex-1 resize-none rounded-xl border border-[#E5E3DF] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C85A17]/30 disabled:opacity-50"
        />
        <button type="submit" disabled={locked || draft.trim().length === 0} className="rounded-lg bg-[#0F0F0F] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
          Send
        </button>
      </form>
    </div>
  );
}
