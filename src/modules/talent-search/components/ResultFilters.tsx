import { useEffect, useState } from "react";
import { splitList, toggleItem, type MinBand, type ResultFilters as Filters, type SortKey } from "../metrics";
import type { Freshness } from "../types";

const BANDS: { value: MinBand; label: string }[] = [
  { value: "any", label: "Any" }, { value: "80", label: "80+" }, { value: "65", label: "65+" }, { value: "45", label: "45+" },
];
const FRESHNESS: { value: Freshness; label: string }[] = [
  { value: "fresh", label: "Fresh" }, { value: "recent", label: "Recent" }, { value: "stale", label: "Stale" }, { value: "unverified", label: "Unverified" },
];
const SORTS: { value: SortKey; label: string }[] = [
  { value: "score", label: "Best match" }, { value: "tenure", label: "Shortest current tenure" },
  { value: "recent", label: "Recently refreshed" }, { value: "freshness", label: "Freshest" },
];

const FIELD = "h-8 rounded-lg border border-[#E5E3DF] bg-white px-2.5 text-sm";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs ${on ? "border-[#C85A17] bg-[#FDF1E8] text-[#C85A17]" : "border-[#E5E3DF] bg-white text-[#3D3D3D]"}`;

interface Props {
  filters: Filters;
  mustHaves: string[];
  onChange: (next: Filters) => void;
}

// Text lists apply on blur or Enter, so typing does not refetch on every keystroke.
function ListInput({ label, value, onCommit }: { label: string; value: string[]; onCommit: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(", "));
  useEffect(() => setText(value.join(", ")), [value]);
  const commit = () => onCommit(splitList(text));
  return (
    <label className="flex flex-col gap-1 text-xs text-[#737373]">
      {label}
      <input
        className={FIELD} value={text} placeholder="Comma separated"
        onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
      />
    </label>
  );
}

export function ResultFilters({ filters, mustHaves, onChange }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  return (
    <div className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-4" data-result-filters>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ListInput label="Company" value={filters.companies} onCommit={(companies) => set({ companies })} />
        <ListInput label="Location" value={filters.locations} onCommit={(locations) => set({ locations })} />
        <label className="flex flex-col gap-1 text-xs text-[#737373]">
          Match band
          <select className={FIELD} value={filters.minBand} onChange={(e) => set({ minBand: e.target.value as MinBand })}>
            {BANDS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#737373]">
          Sort
          <select className={FIELD} value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
            {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      {mustHaves.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#737373]">Skills</span>
          {mustHaves.map((skill) => (
            <button
              key={skill} type="button" data-skill-chip aria-pressed={filters.skills.includes(skill)}
              className={chip(filters.skills.includes(skill))} onClick={() => set({ skills: toggleItem(filters.skills, skill) })}
            >{skill}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[#737373]">Freshness</span>
        {FRESHNESS.map((f) => (
          <button
            key={f.value} type="button" aria-pressed={filters.freshness.includes(f.value)}
            className={chip(filters.freshness.includes(f.value))} onClick={() => set({ freshness: toggleItem(filters.freshness, f.value) })}
          >{f.label}</button>
        ))}
      </div>
    </div>
  );
}
