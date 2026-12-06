import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SenderConnectionSelect } from "@/modules/oauth/SenderConnectionSelect";
import { canSendEmail } from "@/modules/oauth/types";
import { useOAuthConnections } from "@/modules/oauth/useOAuthConnections";
import { useOutreachPreview, useStartSequence } from "../api";
import { errorText } from "../logic";
import { DEFAULT_STEPS, buildStartPayload, inviteLimitError, inviteToast, validateSteps } from "../outreach";
import type { OutreachStep, PoolEntry } from "../types";
import { InviteDialogBody } from "./InviteDialogBody";

interface InviteDialogProps {
  screeningId: string;
  entries: PoolEntry[];
  open: boolean;
  onClose: () => void;
}

export function InviteDialog({ screeningId, entries, open, onClose }: InviteDialogProps) {
  const title = `Invite ${entries.length} ${entries.length === 1 ? "candidate" : "candidates"} to apply`;
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Three emails sent from your Gmail, stopping when they apply or unsubscribe.</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each opening starts from the default copy. */}
        {open && <InviteForm screeningId={screeningId} entries={entries} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ screeningId, entries, onClose }: Omit<InviteDialogProps, "open">) {
  const [steps, setSteps] = useState<OutreachStep[]>(DEFAULT_STEPS);
  const [selected, setSelected] = useState(0);
  const [sender, setSender] = useState("");
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const connections = useOAuthConnections();
  const eligible = (connections.data ?? []).filter(canSendEmail);
  const firstEligible = eligible[0]?.id;
  useEffect(() => {
    if ((sender === "" || sender === "system") && firstEligible) setSender(firstEligible);
  }, [sender, firstEligible]);

  const preview = useOutreachPreview();
  const start = useStartSequence(screeningId);
  const validationError = validateSteps(steps) ?? inviteLimitError(entries.length);
  const hasSender = sender !== "" && sender !== "system";

  const change = (index: number, patch: Partial<OutreachStep>) => {
    preview.reset();
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const insertVar = (name: string) => {
    const el = bodyRef.current;
    const body = steps[selected].body;
    const at = el?.selectionStart ?? body.length;
    const token = `{{${name}}}`;
    change(selected, { body: body.slice(0, at) + token + body.slice(el?.selectionEnd ?? at) });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  };

  const runPreview = () =>
    preview.mutate({ screening_id: screeningId, pool_entry_id: entries[0].entry_id, steps });

  const runStart = async () => {
    try {
      const result = await start.mutateAsync(buildStartPayload(entries.map((e) => e.entry_id), sender, steps));
      toast.success(inviteToast(result));
      onClose();
    } catch {
      // The server's message (409 or 422) is shown inline from start.error; the dialog stays open.
    }
  };

  return (
    <InviteDialogBody
      steps={steps} selected={selected} onSelect={setSelected} onChange={change} onInsertVar={insertVar}
      bodyRef={bodyRef}
      senderControl={<SenderConnectionSelect value={sender} onChange={setSender} disabled={start.isPending} allowSystem={false} />}
      showConnect={!connections.isLoading && eligible.length === 0}
      hasSender={hasSender} validationError={validationError}
      serverError={start.error ? errorText(start.error) : null}
      preview={{
        html: preview.data?.steps[selected]?.html ?? null,
        loading: preview.isPending,
        error: preview.error ? errorText(preview.error) : null,
      }}
      onPreview={runPreview} onCancel={onClose} onStart={runStart} starting={start.isPending}
    />
  );
}
