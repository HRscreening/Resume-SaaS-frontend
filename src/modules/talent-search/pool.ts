import type { ManualPoolStatus, PoolEntry, PoolStatus } from "./types";

export const POOL_STATUSES: PoolStatus[] = ["new", "shortlisted", "invited", "applied", "contacted", "rejected"];
export const POOL_STATUS_LABEL: Record<PoolStatus, string> = {
  new: "New", shortlisted: "Shortlisted", invited: "Invited", applied: "Applied", contacted: "Contacted", rejected: "Rejected",
};
// What a recruiter may set by hand: invited and applied are display and filter values only.
export const MANUAL_POOL_STATUSES: ManualPoolStatus[] = ["new", "shortlisted", "contacted", "rejected"];

export const MAX_SKILL_COLUMNS = 6;
export const REVEAL_CREDITS = 2;
// Minimum match scores; 0 is "Any" and also keeps unscored rows.
export const MATCH_BANDS: { value: number; label: string }[] = [
  { value: 0, label: "Any" }, { value: 80, label: "80+" }, { value: 65, label: "65+" }, { value: 45, label: "45+" },
];

export interface PoolFilters {
  company: string;
  location: string;
  band: number;
}

export const NO_FILTERS: PoolFilters = { company: "", location: "", band: 0 };

export function poolSkillColumns(entries: PoolEntry[]): string[] {
  const seen: string[] = [];
  for (const e of entries) {
    for (const skill of e.must_have_skills) {
      if (!seen.includes(skill)) seen.push(skill);
    }
  }
  return seen.slice(0, MAX_SKILL_COLUMNS);
}

function terms(text: string): string[] {
  return text.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
}

function matchesAny(value: string | null, wanted: string[]): boolean {
  if (wanted.length === 0) return true;
  const hay = (value ?? "").toLowerCase();
  return wanted.some((t) => hay.includes(t));
}

export function filterPool(entries: PoolEntry[], filters: PoolFilters): PoolEntry[] {
  const companies = terms(filters.company);
  const locations = terms(filters.location);
  return entries.filter((e) =>
    matchesAny(e.current_company, companies) &&
    matchesAny(e.location, locations) &&
    (filters.band <= 0 || (e.score != null && e.score >= filters.band)));
}

export function revealCost(selected: PoolEntry[]): number {
  return selected.filter((e) => !e.contact_revealed).length * REVEAL_CREDITS;
}

export interface RevealPlan {
  entries: PoolEntry[];
  count: number;
  credits: number;
}

// Frozen when the dialog opens: refetches during a run mark rows revealed and must not change the totals.
export function revealPlan(selected: PoolEntry[]): RevealPlan {
  const entries = selected.filter((e) => !e.contact_revealed);
  return { entries, count: entries.length, credits: revealCost(selected) };
}

export function applyStatus(entries: PoolEntry[], ids: string[], status: PoolStatus): PoolEntry[] {
  return entries.map((e) => (ids.includes(e.entry_id) ? { ...e, status } : e));
}

export interface RevealOutcome {
  total: number;
  found: number;
  noData: number;
  failed: number;
  failure: string | null;
}

// The bulk reveal endpoint takes at most this many people per request.
export const MAX_BULK_REVEAL = 50;

export interface BulkRevealCounts { total: number; found: number; no_data: number; failed: number; failure: string | null }

// Adds one server batch to the running outcome; `left` is how many were not yet sent when it stopped.
export function addRevealBatch(o: RevealOutcome, b: BulkRevealCounts, left = 0): RevealOutcome {
  return {
    total: o.total, found: o.found + b.found, noData: o.noData + b.no_data,
    failed: o.failed + b.failed + (b.failed > 0 ? left : 0), failure: b.failure ?? o.failure,
  };
}

export function revealSummary(o: RevealOutcome): string {
  const parts = [`Found ${o.found} of ${o.total}.`];
  if (o.noData > 0) parts.push(`${o.noData} had no contact data, and ${o.noData === 1 ? "was" : "were"} not charged.`);
  if (o.failed > 0) parts.push(`${o.failed} could not be checked${o.failure ? `: ${o.failure}` : "."}`);
  return parts.join(" ");
}

// The API accepts at most this many entry ids per bulk status request.
export const MAX_BULK_STATUS = 200;

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

// Sequential, so a failure leaves a known prefix updated and the message can say how many.
export async function applyInChunks(
  ids: readonly string[],
  send: (part: string[]) => Promise<{ updated: number }>,
  size = MAX_BULK_STATUS,
): Promise<number> {
  let updated = 0;
  for (const part of chunk(ids, size)) {
    try {
      updated += (await send(part)).updated;
    } catch (e) {
      const reason = e instanceof Error && e.message ? e.message : "request failed";
      throw new Error(`Updated ${updated} of ${ids.length} before an error: ${reason}`);
    }
  }
  return updated;
}
