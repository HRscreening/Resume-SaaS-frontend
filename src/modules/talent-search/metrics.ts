import type { Freshness } from "./types";

export type MinBand = "any" | "80" | "65" | "45";
export type SortKey = "score" | "tenure" | "recent" | "freshness";

export interface ResultFilters {
  companies: string[];
  locations: string[];
  minBand: MinBand;
  skills: string[];
  freshness: Freshness[];
  sort: SortKey;
}

export const EMPTY_FILTERS: ResultFilters = {
  companies: [], locations: [], minBand: "any", skills: [], freshness: [], sort: "score",
};

export interface Rate {
  numerator: number;
  denominator: number;
  value: number | null;
}

export interface Metrics {
  verified_contact: Rate;
  duplicate: Rate | null;
  stale: Rate;
  acceptance: Rate;
  reply: Rate | null;
  interview_conversion: Rate | null;
  searches: number;
  prospects: number;
}

// Repeated keys for multi-value filters; anything unset is left out so the default query is empty.
export function resultQuery(filters: ResultFilters): URLSearchParams {
  const q = new URLSearchParams();
  if (filters.minBand !== "any") q.set("min_band", filters.minBand);
  filters.companies.forEach((v) => q.append("company", v));
  filters.locations.forEach((v) => q.append("location", v));
  filters.skills.forEach((v) => q.append("skill", v));
  filters.freshness.forEach((v) => q.append("freshness", v));
  if (filters.sort !== "score") q.set("sort", filters.sort);
  return q;
}

export function rateLabel(rate: Rate | null): string {
  if (!rate || rate.value === null) return "No data yet";
  return `${(rate.value * 100).toFixed(1)}% (${rate.numerator} of ${rate.denominator})`;
}

export function splitList(text: string): string[] {
  return text.split(",").map((s) => s.trim()).filter(Boolean);
}

export function toggleItem<T>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter((i) => i !== item) : [...items, item];
}

export function rangeBounds(days: number, now: Date): { start: string; end: string } {
  return { start: new Date(now.getTime() - days * 86_400_000).toISOString(), end: now.toISOString() };
}

export const PROVIDERS = ["internal", "crustdata", "coresignal", "apollo"] as const;

// Placeholder rows may carry over a filter change, never into another search.
// Results keys are ["talent-search", id, "results", "all", query], so index 1 is the search id.
export function keepForSameSearch<T>(id: string | undefined, prev: T | undefined, prevKey: readonly unknown[] | undefined): T | undefined {
  return prevKey !== undefined && prevKey[1] === id ? prev : undefined;
}
