import type { SearchResult } from "./types";

type Verdict = SearchResult["verdict"];

const decided = (v: Verdict | undefined): boolean => v === "shortlisted" || v === "rejected";

/** The rows with one verdict changed, as the server will store it. Returns a new array. */
export function applyVerdict(rows: SearchResult[], resultId: string, verdict: Verdict, reason?: string): SearchResult[] {
  return rows.map((r) =>
    r.id === resultId ? { ...r, verdict, reject_reason: verdict === "rejected" ? reason ?? null : null } : r,
  );
}

/** How verdicts_given moves when one row goes from `before` to `after`. */
export function verdictCountChange(before: Verdict | undefined, after: Verdict): number {
  return Number(decided(after)) - Number(decided(before));
}
