import { useReveal, useSetContactEmail } from "../api";
import { EmailEditor } from "./EmailEditor";
import { NO_CONTACT_DATA, isNoContactData, revealMessage } from "../logic";
import type { RevealedContact } from "../types";

interface RevealViewProps {
  contact: RevealedContact | null;
  error: string | null;
  pending: boolean;
  // Already revealed for this account: the server returns the stored contact without charging.
  revealed?: boolean;
  // Masked values shown before a reveal; the button still fetches the full ones.
  maskedEmail?: string | null;
  maskedPhone?: string | null;
  // The vendor had nothing for this person: nothing was charged and retrying is pointless.
  noData?: boolean;
  onReveal: () => void;
}

export function RevealView({ contact, error, pending, revealed = false, maskedEmail, maskedPhone, noData = false, onReveal }: RevealViewProps) {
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
      {(maskedEmail || maskedPhone) && (
        <div className="space-y-1 text-sm">
          {maskedEmail && <p><span className="text-[#737373]">Email: </span>{maskedEmail}</p>}
          {maskedPhone && <p><span className="text-[#737373]">Phone: </span>{maskedPhone}</p>}
        </div>
      )}
      <button type="button" disabled={pending || noData} onClick={onReveal} className="rounded-md border border-[#E5E3DF] px-3 py-1.5 text-sm font-medium disabled:opacity-50">
        {noData ? NO_CONTACT_DATA : pending ? (revealed ? "Loading…" : "Revealing…") : revealed ? "Show contact" : "Reveal contact"}
      </button>
      {!revealed && !noData && <p className="text-xs text-[#A3A3A3]">Uses credits. Contact details stay hidden until you reveal them.</p>}
      {error && !noData && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

// Keyed by prospect by the caller, so a revealed contact never carries over to another person.
export function RevealButton({ prospectId, revealed = false, maskedEmail, maskedPhone }: { prospectId: string; revealed?: boolean; maskedEmail?: string | null; maskedPhone?: string | null }) {
  const reveal = useReveal();
  const setEmail = useSetContactEmail();
  const contact = setEmail.data ?? reveal.data ?? null;
  return (
    <div className="space-y-2">
      <RevealView
        contact={contact}
        error={reveal.error ? revealMessage(reveal.error) : null}
        pending={reveal.isPending}
        revealed={revealed}
        maskedEmail={maskedEmail}
        maskedPhone={maskedPhone}
        noData={isNoContactData(reveal.error)}
        onReveal={() => reveal.mutate(prospectId)}
      />
      <EmailEditor
        key={contact?.email ?? "none"}
        hasEmail={!!(contact?.email || maskedEmail)}
        saving={setEmail.isPending}
        error={setEmail.error ? revealMessage(setEmail.error) : null}
        onSave={(email) => setEmail.mutate({ prospectId, email })}
      />
    </div>
  );
}

