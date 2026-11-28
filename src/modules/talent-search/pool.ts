import type { PoolEntry, PoolStatus } from "./types";

export const POOL_STATUSES: PoolStatus[] = ["new", "shortlisted", "contacted", "rejected"];
export const POOL_STATUS_LABEL: Record<PoolStatus, string> = {
  new: "New", shortlisted: "Shortlisted", contacted: "Contacted", rejected: "Rejected",
};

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

// The target column's id is a status; anything else (dropped outside, same column) changes nothing.
export function nextStatusOnDrop(current: PoolStatus, overId: string | null): PoolStatus | null {
  const target = POOL_STATUSES.find((s) => s === overId);
  return target && target !== current ? target : null;
}

export interface RevealOutcome {
  total: number;
  found: number;
  noData: number;
  failed: number;
  failure: string | null;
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

export interface LandingPick {
  param: string | undefined;
  job: string;
}

// A pick belongs to the job param it was made under, so a new param (Get more candidates) is never
// shadowed by an old pick. On a search page the Pool is always that search's job.
export function landingPoolJobId(v: { searchId: string | undefined; searchJob: string | null; pick: LandingPick | null; jobParam: string | undefined }): string {
  if (v.searchId) return v.searchJob ?? "";
  return v.pick && v.pick.param === v.jobParam ? v.pick.job : v.jobParam ?? "";
}
