import { MANUAL_POOL_STATUSES, MATCH_BANDS, POOL_STATUS_LABEL, type PoolFilters } from "../pool";
import type { ManualPoolStatus } from "../types";

export type PoolView = "table" | "board";

interface PoolToolbarProps {
  view: PoolView;
  onView: (view: PoolView) => void;
  filters: PoolFilters;
  onFilters: (filters: PoolFilters) => void;
  selectedCount: number;
  busy: boolean;
  onBulkReveal: () => void;
  onInvite: () => void;
  onMove: (status: ManualPoolStatus) => void;
  onReject: () => void;
  onMoreCandidates: () => void;
}

const BTN = "h-9 rounded-md border border-[#E5E3DF] bg-white px-3 text-sm font-medium disabled:opacity-50";
const FIELD = "h-9 rounded-md border border-[#E5E3DF] bg-white px-2 text-sm";

export function PoolToolbar(p: PoolToolbarProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="View" className="inline-flex overflow-hidden rounded-md border border-[#E5E3DF]">
          {(["table", "board"] as const).map((v) => (
            <button
              key={v} type="button" aria-pressed={p.view === v} onClick={() => p.onView(v)}
              className={`h-9 px-3 text-sm font-medium ${p.view === v ? "bg-[#0F0F0F] text-white" : "bg-white"}`}
            >
              {v === "table" ? "Table" : "Board"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={p.selectedCount === 0 || p.busy} onClick={p.onInvite} className={BTN}>Invite to apply</button>
          <button type="button" onClick={p.onMoreCandidates} className={BTN}>Get more candidates</button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs text-[#737373]">
          <span className="block">Company</span>
          <input
            value={p.filters.company} onChange={(e) => p.onFilters({ ...p.filters, company: e.target.value })}
            placeholder="Any, comma separated" className={`${FIELD} w-44`}
          />
        </label>
        <label className="space-y-1 text-xs text-[#737373]">
          <span className="block">Location</span>
          <input
            value={p.filters.location} onChange={(e) => p.onFilters({ ...p.filters, location: e.target.value })}
            placeholder="Any, comma separated" className={`${FIELD} w-44`}
          />
        </label>
        <label className="space-y-1 text-xs text-[#737373]">
          <span className="block">Match</span>
          <select value={p.filters.band} onChange={(e) => p.onFilters({ ...p.filters, band: Number(e.target.value) })} className={FIELD}>
            {MATCH_BANDS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </label>
      </div>

      {p.selectedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FAFAF8] px-3 py-2">
          <span className="text-sm font-medium">{p.selectedCount} selected</span>
          <button type="button" disabled={p.busy} onClick={p.onBulkReveal} className={BTN}>Reveal contacts</button>
          <select
            aria-label="Move to" value="" disabled={p.busy} onChange={(e) => e.target.value && p.onMove(e.target.value as ManualPoolStatus)}
            className={FIELD}
          >
            <option value="">Move to…</option>
            {MANUAL_POOL_STATUSES.map((s) => <option key={s} value={s}>{POOL_STATUS_LABEL[s]}</option>)}
          </select>
          <button type="button" disabled={p.busy} onClick={p.onReject} className={BTN}>Reject</button>
        </div>
      )}
    </div>
  );
}
