import type { JobOption } from "../types";

interface JobPoolPickerProps {
  jobs: JobOption[];
  jobId: string;
  onJob: (id: string) => void;
}

// A job's Pool outlives the search that filled it, so it is reachable by job too.
export function JobPoolPicker({ jobs, jobId, onJob }: JobPoolPickerProps) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="block font-medium">View a job's pool</span>
      <select value={jobId} onChange={(e) => onJob(e.target.value)} className="h-9 min-w-[14rem] rounded-md border border-[#E5E3DF] bg-white px-2">
        <option value="">Choose a job</option>
        {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
      </select>
    </label>
  );
}
