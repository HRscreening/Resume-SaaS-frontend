import { DEFAULT_TARGET, MAX_TARGET, MIN_TARGET, canPressStart, clampTarget, runBarNotices } from "../logic";
import type { JobOption, TalentSearch } from "../types";

interface RunBarProps {
  jobs: JobOption[];
  jobId: string;
  target: number;
  search: Pick<TalentSearch, "status" | "found_count" | "target_count" | "provider_status">;
  pending: boolean;
  error: string | null;
  locked?: boolean;
  onJob: (id: string) => void;
  onTarget: (n: number) => void;
  onStart: () => void;
}

export { DEFAULT_TARGET };

export function RunBar({ jobs, jobId, target, search, pending, error, locked, onJob, onTarget, onStart }: RunBarProps) {
  const notices = runBarNotices(search);
  const running = search.status === "running" || !!locked;
  return (
    <div data-slot="run-bar" className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-5">
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-sm">
          <span className="block font-medium">Add candidates to job</span>
          <select value={jobId} onChange={(e) => onJob(e.target.value)} disabled={running} className="h-9 min-w-[14rem] rounded-md border border-[#E5E3DF] bg-white px-2">
            <option value="">Choose a job</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">How many</span>
          <input
            type="number" min={MIN_TARGET} max={MAX_TARGET} value={target} disabled={running}
            onChange={(e) => onTarget(clampTarget(e.target.valueAsNumber))}
            className="h-9 w-24 rounded-md border border-[#E5E3DF] px-2 tabular-nums"
          />
        </label>
        <button type="button" disabled={!canPressStart(jobId, search.status, pending)} onClick={onStart} className="h-9 rounded-md bg-[#C85A17] px-4 text-sm font-semibold text-white disabled:opacity-40">
          Start run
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
