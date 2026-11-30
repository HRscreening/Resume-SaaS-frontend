import { sourceLabel } from "./logic";
import type { TalentSearch, TemplatedJD } from "./types";

const STALE_SAMPLING_MS = 20 * 60 * 1000;
const WITH_RESULTS = ["sampled", "running", "completed", "stopped_no_credits"];

export type StepState = "done" | "active" | "waiting" | "unavailable";
export interface ProcessingStep { label: string; state: StepState }

/** Where an old `?id=` link should land: candidates only when approved and past sampling. */
export function legacyTarget(search: TalentSearch): "jd" | "candidates" {
  return search.jd_approved && WITH_RESULTS.includes(search.status) ? "candidates" : "jd";
}

export function approveButton(search: TalentSearch): { enabled: boolean; label: string; reason: string | null } {
  const label = search.jd_approved && search.jd_edited_since_approval
    ? "Approve changes and search again"
    : "Approve and search";
  if (search.status === "running") return { enabled: false, label, reason: "A search is running" };
  if (search.approval_missing.length > 0) {
    return { enabled: false, label, reason: `Still needed: ${search.approval_missing.join(", ")}` };
  }
  return { enabled: true, label, reason: null };
}

export function processingSteps(search: TalentSearch): ProcessingStep[] {
  const sources = Object.keys(search.provider_status);
  const labels = sources.map(sourceLabel).join(" and ");
  const allDown = sources.length > 0 && sources.every((s) => search.provider_status[s] !== "ok");
  const sampling = search.status === "sampling";
  const finished = WITH_RESULTS.includes(search.status);
  const searchState: StepState = allDown ? "unavailable" : sampling ? "active" : finished ? "done" : "waiting";
  return [
    { label: "Reading your JD", state: sampling || finished ? "done" : "active" },
    { label: labels ? `Searching ${labels}` : "Searching", state: searchState },
    { label: "Ranking candidates", state: finished ? "done" : "waiting" },
  ];
}

export function processingOutcome(search: TalentSearch, now: Date): "wait" | "ready" | "failed" {
  if (WITH_RESULTS.includes(search.status)) return "ready";
  if (search.status === "failed") return "failed";
  if (search.status === "sampling" && search.updated_at) {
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
