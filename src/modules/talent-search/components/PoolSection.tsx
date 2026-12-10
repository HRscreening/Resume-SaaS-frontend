import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { talentSearchKeys, useBulkPoolStatus, useBulkReveal, useReveal } from "../api";
import { errorText, revealMessage } from "../logic";
import { MAX_BULK_REVEAL, NO_FILTERS, addRevealBatch, chunk, filterPool, revealPlan, revealSummary, type PoolFilters, type RevealOutcome, type RevealPlan } from "../pool";
import type { ManualPoolStatus, PoolEntry } from "../types";
import { BulkRevealDialog } from "./BulkRevealDialog";
import { InviteDialog } from "./InviteDialog";
import { PoolTable } from "./PoolTable";
import { PoolToolbar } from "./PoolToolbar";

interface PoolSectionProps {
  screeningId: string;
  entries: PoolEntry[];
  onOpen: (entry: PoolEntry) => void;
  onMoreCandidates: () => void;
}

export function PoolSection({ screeningId, entries, onOpen, onMoreCandidates }: PoolSectionProps) {
  const [filters, setFilters] = useState<PoolFilters>(NO_FILTERS);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [plan, setPlan] = useState<RevealPlan | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [rowRevealId, setRowRevealId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [inviting, setInviting] = useState<PoolEntry[] | null>(null);

  const qc = useQueryClient();
  const reveal = useReveal();
  const bulkReveal = useBulkReveal();
  const bulkStatus = useBulkPoolStatus(screeningId);

  const visible = useMemo(() => filterPool(entries, filters), [entries, filters]);
  const selected = useMemo(() => visible.filter((e) => selectedIds.has(e.entry_id)), [visible, selectedIds]);

  const toggle = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelectedIds(visible.every((e) => selectedIds.has(e.entry_id)) ? new Set() : new Set(visible.map((e) => e.entry_id)));

  const bulkMove = (status: ManualPoolStatus) =>
    bulkStatus.mutate({ entryIds: selected.map((e) => e.entry_id), status }, { onSuccess: () => setSelectedIds(new Set()) });

  const revealOne = async (entry: PoolEntry) => {
    setRowRevealId(entry.entry_id);
    setRowError(null);
    try {
      await reveal.mutateAsync(entry.prospect_id);
    } catch (e) {
      setRowError(`${entry.full_name ?? "Candidate"}: ${revealMessage(e)}`);
    } finally {
      setRowRevealId(null);
    }
  };

  // The server reveals each batch in turn and stops at the first failure such as running out of credits.
  const confirmBulkReveal = async () => {
    if (!plan) return;
    const ids = plan.entries.map((e) => e.prospect_id);
    setRevealing(true);
    let outcome: RevealOutcome = { total: ids.length, found: 0, noData: 0, failed: 0, failure: null };
    let sent = 0;
    for (const part of chunk(ids, MAX_BULK_REVEAL)) {
      sent += part.length;
      try {
        const batch = await bulkReveal.mutateAsync(part);
        outcome = addRevealBatch(outcome, batch, ids.length - sent);
        if (batch.failed > 0) break;
      } catch (e) {
        outcome = { ...outcome, failed: ids.length - sent + part.length, failure: revealMessage(e) };
        break;
      }
    }
    await qc.invalidateQueries({ queryKey: talentSearchKeys.pool(screeningId) });
    setSummary(revealSummary(outcome));
    setRevealing(false);
  };

  const closeDialog = () => { setPlan(null); setSummary(null); };

  const actionError = bulkStatus.error ? errorText(bulkStatus.error) : rowError;

  return (
    <div className="space-y-3">
      <PoolToolbar
        filters={filters} onFilters={setFilters} selectedCount={selected.length}
        busy={bulkStatus.isPending || revealing} onBulkReveal={() => setPlan(revealPlan(selected))} onInvite={() => setInviting(selected)} onMove={bulkMove}
        onReject={() => bulkMove("rejected")} onMoreCandidates={onMoreCandidates}
      />
      {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
      <PoolTable
        entries={visible} onOpen={onOpen} selected={selectedIds} onToggle={toggle} onToggleAll={toggleAll}
        onReveal={revealOne} revealingId={rowRevealId} filtered={entries.length > 0 && visible.length === 0}
      />
      <InviteDialog
        screeningId={screeningId} entries={inviting ?? []} open={inviting !== null}
        onClose={() => { setInviting(null); }}
      />
      <BulkRevealDialog
        open={plan !== null} count={plan?.count ?? 0} credits={plan?.credits ?? 0} running={revealing}
        summary={summary} onConfirm={confirmBulkReveal} onClose={closeDialog}
      />
    </div>
  );
}
