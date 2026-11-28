import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface BulkRevealDialogProps {
  open: boolean;
  count: number;
  credits: number;
  running: boolean;
  summary: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function bulkRevealTitle(count: number, credits: number): string {
  return `Reveal contacts for ${count} ${count === 1 ? "person" : "people"}: ${credits} credits`;
}

export function BulkRevealDialog({ open, count, credits, running, summary, onConfirm, onClose }: BulkRevealDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !running) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{bulkRevealTitle(count, credits)}</DialogTitle>
          <DialogDescription>
            {summary ?? "Nothing is charged for people with no contact data, or for contacts you already revealed."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          {summary ? (
            <button type="button" onClick={onClose} className="h-9 rounded-md bg-[#0F0F0F] px-4 text-sm font-medium text-white">Done</button>
          ) : (
            <>
              <button type="button" disabled={running} onClick={onClose} className="h-9 rounded-md border border-[#E5E3DF] px-4 text-sm font-medium disabled:opacity-50">Cancel</button>
              <button type="button" disabled={running || count === 0} onClick={onConfirm} className="h-9 rounded-md bg-[#0F0F0F] px-4 text-sm font-medium text-white disabled:opacity-50">
                {running ? "Revealing…" : "Confirm"}
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
