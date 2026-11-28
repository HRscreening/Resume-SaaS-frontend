import { useReveal } from "../api";
import { revealMessage } from "../logic";
import type { RevealedContact } from "../types";

interface RevealViewProps {
  contact: RevealedContact | null;
  error: string | null;
  pending: boolean;
  // Already revealed for this account: the server returns the stored contact without charging.
  revealed?: boolean;
  onReveal: () => void;
}

export function RevealView({ contact, error, pending, revealed = false, onReveal }: RevealViewProps) {
  if (contact) {
    return (
      <div className="space-y-1 text-sm">
        {contact.email && <p><span className="text-[#737373]">Email: </span>{contact.email}</p>}
        {contact.phone && <p><span className="text-[#737373]">Phone: </span>{contact.phone}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <button type="button" disabled={pending} onClick={onReveal} className="rounded-md border border-[#E5E3DF] px-3 py-1.5 text-sm font-medium disabled:opacity-50">
        {pending ? (revealed ? "Loading…" : "Revealing…") : revealed ? "Show contact" : "Reveal contact"}
      </button>
      {!revealed && <p className="text-xs text-[#A3A3A3]">Uses credits. Contact details stay hidden until you reveal them.</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

// Keyed by prospect by the caller, so a revealed contact never carries over to another person.
export function RevealButton({ prospectId, revealed = false }: { prospectId: string; revealed?: boolean }) {
  const reveal = useReveal();
  return (
    <RevealView
      contact={reveal.data ?? null}
      error={reveal.error ? revealMessage(reveal.error) : null}
      pending={reveal.isPending}
      revealed={revealed}
      onReveal={() => reveal.mutate(prospectId)}
    />
  );
}
