import { isStale, sourceLabel } from "./logic";
import type { SearchListItem, SearchSpec, SearchStatus, TalentSearch, TemplatedJD } from "./types";

const STALE_SAMPLING_MS = 20 * 60 * 1000;
// "done" is the legacy Lite status, "searching" its in-progress twin of "sampling".
const WITH_RESULTS: readonly SearchStatus[] = ["sampled", "running", "completed", "stopped_no_credits", "done"];
const SAMPLING: readonly SearchStatus[] = ["sampling", "searching"];

const BUSY: readonly SearchStatus[] = ["sampling", "running", "searching"];

/** A search is in flight: the JD page locks every control that would answer 409. */
export function isSearchBusy(status: SearchStatus): boolean {
  return BUSY.includes(status);
}

/** In flight and not lost: a search stale for 20 minutes is startable again, as on the backend. */
export function isSearchLocked(search: Pick<TalentSearch, "status" | "updated_at">, now: number): boolean {
  return isSearchBusy(search.status) && !isStale(search.status, search.updated_at, now);
}

/** The `?job=` param as a navigation search object, so the job context survives every hop. */
export function carryJob(job: string | undefined): { job?: string } {
  return job ? { job } : {};
}

/** The back link on the pool page: to the search's candidates when it was opened from one, else to Find candidates. */
export function poolBackLink(from: string | undefined, job: string | undefined):
  { label: string; to: "/talent-search/$id/candidates" | "/talent-search"; params?: { id: string }; search: { job?: string } } {
  return from
    ? { label: "Back to candidates", to: "/talent-search/$id/candidates", params: { id: from }, search: carryJob(job) }
    : { label: "Back to Find candidates", to: "/talent-search", search: carryJob(job) };
}

/** An approved JD with no change since. Only then are the candidates shown (and a full run offered):
 * after a change the preview no longer matches the brief, so the JD page asks for approval again. */
export function candidatesOpen(search: Pick<TalentSearch, "jd_approved" | "jd_edited_since_approval">): boolean {
  return search.jd_approved && !search.jd_edited_since_approval;
}

export type StepState = "done" | "active" | "waiting" | "unavailable";
export interface ProcessingStep { label: string; state: StepState; unavailableSources?: string[] }

/** Where an old `?id=` link should land: candidates only when approved and past sampling. */
export function legacyTarget(search: Pick<TalentSearch, "jd_approved" | "status">): "jd" | "candidates" {
  return search.jd_approved && WITH_RESULTS.includes(search.status) ? "candidates" : "jd";
}

/** Same rule for a row of the recent-searches list. */
export function recentTarget(item: Pick<SearchListItem, "approved" | "status">): "jd" | "candidates" {
  return legacyTarget({ jd_approved: item.approved, status: item.status });
}

/** "Company · Location · Type", skipping the parts that are missing. */
export function jdHeaderLine(jd: TemplatedJD): string {
  return [jd.company_name, jd.location, jd.employment_type]
    .map((part) => (part ?? "").trim())
    .filter((part) => part !== "")
    .join(" · ");
}

export function approveButton(search: TalentSearch, now: number = Date.now()): { enabled: boolean; label: string; reason: string | null } {
  const label = search.jd_approved && search.jd_edited_since_approval
    ? "Approve changes and search again"
    : "Approve and search";
  if (isSearchLocked(search, now)) return { enabled: false, label, reason: "A search is running" };
  if (search.approval_missing.length > 0) {
    return { enabled: false, label, reason: `Still needed: ${search.approval_missing.join(", ")}` };
  }
  return { enabled: true, label, reason: null };
}

export function processingSteps(search: TalentSearch): ProcessingStep[] {
  const entries = Object.entries(search.provider_status);
  const working = entries.filter(([, state]) => state === "ok").map(([name]) => sourceLabel(name));
  const skipped = entries.filter(([, state]) => state !== "ok").map(([name]) => sourceLabel(name));
  const allDown = entries.length > 0 && working.length === 0;
  const sampling = SAMPLING.includes(search.status);
  const finished = WITH_RESULTS.includes(search.status);
  const searchState: StepState = allDown ? "unavailable" : sampling ? "active" : finished ? "done" : "waiting";
  return [
    { label: "Reading your JD", state: sampling || finished ? "done" : "active" },
    {
      label: working.length > 0 ? `Searching ${working.join(" and ")}` : "Searching",
      state: searchState,
      unavailableSources: skipped,
    },
    { label: "Ranking candidates", state: finished ? "done" : "waiting" },
  ];
}

export function processingOutcome(search: TalentSearch, now: Date): "wait" | "ready" | "failed" {
  if (WITH_RESULTS.includes(search.status)) return "ready";
  if (search.status === "failed") return "failed";
  if (SAMPLING.includes(search.status) && search.updated_at) {
    const updated = new Date(search.updated_at).getTime();
    if (!Number.isNaN(updated) && now.getTime() - updated > STALE_SAMPLING_MS) return "failed";
  }
  return "wait";
}

export function orderedSections(structured: TemplatedJD | null): TemplatedJD["sections"] {
  if (!structured) return [];
  return [...structured.sections]
    .filter((s) => (s.description ?? "").trim() !== "" || s.bullets.length > 0)
    .sort((a, b) => a.order - b.order);
}

/** "City, Region · 3+ years" for the candidates header, skipping what the spec lacks. */
export function specSummaryLine(spec: Pick<SearchSpec, "locations" | "min_years" | "max_years" | "work_mode">): string {
  const places = spec.locations
    .map((l) => [l.city, l.region, l.country].map((p) => (p ?? "").trim()).filter((p) => p !== "")[0] ?? "")
    .filter((p) => p !== "");
  const location = places.length > 0 ? places.join(", ") : spec.work_mode === "remote" ? "Remote" : "";
  const min = spec.min_years ?? null;
  const max = spec.max_years ?? null;
  const years = min !== null && max !== null ? `${min} to ${max} years` : min !== null ? `${min}+ years` : max !== null ? `up to ${max} years` : "";
  return [location, years].filter((p) => p !== "").join(" · ");
}
