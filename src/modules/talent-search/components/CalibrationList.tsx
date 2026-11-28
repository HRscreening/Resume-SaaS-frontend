import { useState } from "react";
import { formatScore } from "../scoreExplain";
import { cn } from "@/lib/utils";
import { MIN_VERDICTS, REJECT_REASONS, canStartRun, counterLabel, rejectReady } from "../logic";
import type { SearchResult } from "../types";
import { ProspectAvatar } from "./ProspectAvatar";

interface CalibrationListProps {
  results: SearchResult[];
  verdictsGiven: number;
  skipped: boolean;
  busy?: boolean;
  onVerdict: (result: SearchResult, verdict: SearchResult["verdict"], reason?: string) => void;
  onOpen: (result: SearchResult) => void;
  onSkip: () => void;
  onStartRun: () => void;
}

function Row({ result, busy, onVerdict, onOpen }: { result: SearchResult; busy: boolean; onVerdict: CalibrationListProps["onVerdict"]; onOpen: CalibrationListProps["onOpen"] }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const shortlisted = result.verdict === "shortlisted";
  const rejected = result.verdict === "rejected";

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => onOpen(result)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <ProspectAvatar name={result.full_name} photoUrl={result.photo_url} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-[#0F0F0F]">{result.full_name ?? "Name hidden"}</span>
            <span className="block truncate text-xs text-[#737373]">
              {[result.current_title, result.current_company].filter(Boolean).join(" at ")}
            </span>
          </span>
        </button>
        <span className="text-xs font-semibold tabular-nums text-[#5C5C5C]">{formatScore(result.score)}%</span>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => { setRejecting(false); onVerdict(result, shortlisted ? "pending" : "shortlisted"); }}
            className={cn("rounded-md border px-2 py-1 text-xs disabled:opacity-40", shortlisted ? "border-green-600 bg-green-50 text-green-700" : "border-[#E5E3DF]")}
          >
            Shortlist
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => (rejected ? onVerdict(result, "pending") : setRejecting((v) => !v))}
            className={cn("rounded-md border px-2 py-1 text-xs disabled:opacity-40", rejected ? "border-red-500 bg-red-50 text-red-600" : "border-[#E5E3DF]")}
          >
            Reject
          </button>
        </div>
      </div>
      {result.summary && <p className="text-xs text-[#5C5C5C]">{result.summary}</p>}
      {rejected && result.reject_reason && <p className="text-xs text-red-600">Rejected: {result.reject_reason}</p>}
      {rejecting && !rejected && (
        <div className="flex items-center gap-2">
          <select
            aria-label={`Reason for rejecting ${result.full_name ?? "this profile"}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="rounded-md border border-[#E5E3DF] bg-white px-2 py-1 text-xs"
          >
            <option value="">Pick a reason</option>
            {REJECT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button
            type="button"
            disabled={busy || !rejectReady(reason)}
            onClick={() => { onVerdict(result, "rejected", reason); setRejecting(false); setReason(""); }}
            className="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-40"
          >
            Confirm reject
          </button>
        </div>
      )}
    </li>
  );
}

export function CalibrationList({ results, verdictsGiven, skipped, busy = false, onVerdict, onOpen, onSkip, onStartRun }: CalibrationListProps) {
  const ready = canStartRun(verdictsGiven, skipped);
  return (
    <section className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white">
      <div className="space-y-1 px-4 pt-4">
        <h2 className="text-base font-semibold text-[#0F0F0F]">Check a free sample</h2>
        <p className="text-sm text-[#737373]">
          Shortlist or reject at least {MIN_VERDICTS} of these {results.length} profiles so the full search learns what a good match looks like.
        </p>
      </div>
      <ul className="divide-y divide-[#F3F1ED] border-y border-[#F3F1ED]">
        {results.map((r) => <Row key={r.id} result={r} busy={busy} onVerdict={onVerdict} onOpen={onOpen} />)}
      </ul>
      <div className="flex flex-wrap items-center gap-4 px-4 pb-4">
        <button type="button" disabled={!ready} onClick={onStartRun} className="rounded-lg bg-[#C85A17] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
          Start full run
        </button>
        <span className="text-sm text-[#5C5C5C]">{skipped ? "Calibration skipped" : counterLabel(verdictsGiven)}</span>
        {!skipped && (
          <button type="button" onClick={onSkip} className="text-sm text-[#5C5C5C] underline">Skip calibration</button>
        )}
      </div>
    </section>
  );
}
