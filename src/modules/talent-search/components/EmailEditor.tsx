import { useState } from "react";

// A loose check only; the server validates the address properly.
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

interface EmailEditorProps {
  hasEmail: boolean;
  saving: boolean;
  error: string | null;
  onSave: (email: string) => void;
  initialOpen?: boolean;
}

export function EmailEditor({ hasEmail, saving, error, onSave, initialOpen = false }: EmailEditorProps) {
  const [open, setOpen] = useState(initialOpen);
  const [value, setValue] = useState("");
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-[#5C5C5C] underline underline-offset-2">
        {hasEmail ? "Change email" : "Add email"}
      </button>
    );
  }
  const valid = looksLikeEmail(value);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => { e.preventDefault(); if (valid) onSave(value.trim()); }}
    >
      <label htmlFor="contact-email" className="block text-xs font-medium text-[#404040]">
        {hasEmail ? "New email address" : "Email address"}
      </label>
      <input
        id="contact-email" type="email" autoFocus value={value} onChange={(e) => setValue(e.target.value)}
        placeholder="name@company.com"
        className="w-full rounded-md border border-[#E5E3DF] px-3 py-1.5 text-sm"
      />
      <div className="flex gap-2">
        <button type="submit" disabled={!valid || saving} className="rounded-md bg-[#0F0F0F] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" disabled={saving} onClick={() => { setOpen(false); setValue(""); }} className="rounded-md border border-[#E5E3DF] px-3 py-1.5 text-sm">
          Cancel
        </button>
      </div>
      <p className="text-xs text-[#A3A3A3]">Free. Used for invites to this candidate.</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
