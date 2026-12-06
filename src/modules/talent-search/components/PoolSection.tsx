import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { talentSearchKeys, useBulkPoolStatus, useQuietReveal, useReveal, useSetPoolStatus } from "../api";
import { errorText, isNoContactData, revealMessage } from "../logic";
import { NO_FILTERS, filterPool, revealPlan, revealSummary, type PoolFilters, type RevealOutcome, type RevealPlan } from "../pool";
import type { ManualPoolStatus, PoolEntry } from "../types";
import { BulkRevealDialog } from "./BulkRevealDialog";
import { InviteDialog } from "./InviteDialog";
import { PoolBoard } from "./PoolBoard";
import { PoolTable } from "./PoolTable";
import { PoolToolbar, type PoolView } from "./PoolToolbar";

const VIEW_KEY = "talent-search.pool-view";

function readView(): PoolView {
  try {
    return localStorage.getItem(VIEW_KEY) === "board" ? "board" : "table";
  } catch {
    return "table";
  }
}

function saveView(view: PoolView) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Storage can be blocked; the choice then lasts for this visit only.
  }
}

interface PoolSectionProps {
  screeningId: string;
  entries: PoolEntry[];
  onOpen: (entry: PoolEntry) => void;
  onMoreCandidates: () => void;
}

export function PoolSection({ screeningId, entries, onOpen, onMoreCandidates }: PoolSectionProps) {
  const [view, setView] = useState<PoolView>(readView);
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
  const quietReveal = useQuietReveal();
  const setStatus = useSetPoolStatus(screeningId);
  const bulkStatus = useBulkPoolStatus(screeningId);

  const visible = useMemo(() => filterPool(entries, filters), [entries, filters]);
  const selected = useMemo(() => visible.filter((e) => selectedIds.has(e.entry_id)), [visible, selectedIds]);

  // The board has no checkboxes, so a hidden selection must not stay armed for the toolbar.
  const changeView = (next: PoolView) => { setView(next); saveView(next); setSelectedIds(new Set()); };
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

  // One request per person, one after another, so a credits failure stops the rest.
  const confirmBulkReveal = async () => {
    if (!plan) return;
    const unrevealed = plan.entries;
    setRevealing(true);
    let outcome: RevealOutcome = { total: unrevealed.length, found: 0, noData: 0, failed: 0, failure: null };
    for (const [index, entry] of unrevealed.entries()) {
      try {
        await quietReveal.mutateAsync(entry.prospect_id);
        outcome = { ...outcome, found: outcome.found + 1 };
      } catch (e) {
        if (isNoContactData(e)) {
          outcome = { ...outcome, noData: outcome.noData + 1 };
        } else {
          outcome = { ...outcome, failed: unrevealed.length - index, failure: revealMessage(e) };
          break;
        }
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
        view={view} onView={changeView} filters={filters} onFilters={setFilters} selectedCount={selected.length}
        busy={bulkStatus.isPending || revealing} onBulkReveal={() => setPlan(revealPlan(selected))} onInvite={() => setInviting(selected)} onMove={bulkMove}
        onReject={() => bulkMove("rejected")} onMoreCandidates={onMoreCandidates}
      />
      {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
      {view === "table" ? (
        <PoolTable
          entries={visible} onOpen={onOpen} selected={selectedIds} onToggle={toggle} onToggleAll={toggleAll}
          onReveal={revealOne} revealingId={rowRevealId} filtered={entries.length > 0 && visible.length === 0}
        />
      ) : (
        <PoolBoard
          entries={visible} onOpen={onOpen} onMove={(e, status) => setStatus.mutate({ entryId: e.entry_id, status })}
          error={setStatus.error ? errorText(setStatus.error) : null}
        />
      )}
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
