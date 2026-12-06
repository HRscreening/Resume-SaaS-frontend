import { useState } from "react";
import { DEFAULT_TARGET, MAX_TARGET, MIN_TARGET, canPressStart, parseTarget, runBarNotices, runButtonLabel } from "../logic";
import type { JobOption, TalentSearch } from "../types";

interface RunBarProps {
  jobs: JobOption[];
  jobId: string;
  target: number;
  search: Pick<TalentSearch, "status" | "found_count" | "target_count" | "provider_status">;
  pending: boolean;
  error: string | null;
  // A run whose worker was lost: it reads as running but may be started again.
  stale?: boolean;
  // Set when the search has no job yet: the empty choice then means "create this job from the JD".
  newJobTitle?: string;
  onJob: (id: string) => void;
  onTarget: (n: number) => void;
  onStart: (target: number) => void;
}

export { DEFAULT_TARGET };

export function RunBar({ jobs, jobId, target, search, pending, error, stale = false, newJobTitle, onJob, onTarget, onStart }: RunBarProps) {
  const [raw, setRaw] = useState(String(target));
  const notices = runBarNotices(search);
  const running = search.status === "running" && !stale;
  const parsed = parseTarget(raw);
  const commit = () => {
    if (parsed === null) return;
    setRaw(String(parsed));
    onTarget(parsed);
  };
  return (
    <div data-slot="run-bar" className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-5">
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Add candidates to job</span>
          <select value={jobId} onChange={(e) => onJob(e.target.value)} disabled={running} className="h-9 min-w-[14rem] rounded-md border border-[#E5E3DF] bg-white px-2">
            <option value="">{newJobTitle ? `New job: ${newJobTitle}` : "Choose a job"}</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">How many</span>
          <input
            type="number" min={MIN_TARGET} max={MAX_TARGET} value={raw} disabled={running}
            onChange={(e) => setRaw(e.target.value)}
            onBlur={commit}
            className="h-9 w-24 rounded-md border border-[#E5E3DF] px-2 tabular-nums"
          />
        </label>
        <button
          type="button"
          disabled={running || parsed === null || !canPressStart(jobId, search.status, pending, stale, !!newJobTitle)}
          onClick={() => { if (parsed !== null) { commit(); onStart(parsed); } }}
          className="h-9 rounded-md bg-[#C85A17] px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          {runButtonLabel(search.status, stale)}
        </button>
      </div>
      {notices.progress && <p className="text-sm text-[#3D3D3D]">{notices.progress}</p>}
      {notices.credits && (
        <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">
          {notices.credits} <a href="/usage" className="underline">Add credits on the Usage page</a>
        </p>
      )}
      {notices.degraded.map((text) => <p key={text} className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{text}</p>)}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
