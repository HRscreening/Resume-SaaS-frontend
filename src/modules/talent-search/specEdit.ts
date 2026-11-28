import type { SearchSpec } from "./types";

export type ListField =
  | "must_have_skills" | "nice_to_have_skills" | "title_variants"
  | "target_companies" | "signals" | "anti_signals";

export const MAX_YEARS = 40;

export function removeItem(spec: SearchSpec, field: ListField, value: string): SearchSpec {
  return { ...spec, [field]: spec[field].filter((v) => v !== value) };
}

// Returns the same object when there is nothing to add, so callers can skip a re-render.
export function addItem(spec: SearchSpec, field: ListField, raw: string): SearchSpec {
  const value = raw.trim();
  if (!value || spec[field].includes(value)) return spec;
  return { ...spec, [field]: [...spec[field], value] };
}

export function setYears(spec: SearchSpec, key: "min_years" | "max_years", raw: string): SearchSpec {
  const value = raw === "" ? null : Math.max(0, Math.min(MAX_YEARS, Number(raw)));
  return { ...spec, [key]: value };
}

export function yearsInvalid(spec: SearchSpec): boolean {
  return spec.min_years != null && spec.max_years != null && spec.min_years > spec.max_years;
}

export function saveBlocked(spec: SearchSpec): boolean {
  return yearsInvalid(spec) || spec.role_title.trim().length === 0;
}

export function sampleBlocked(spec: SearchSpec): boolean {
  return saveBlocked(spec) || (spec.must_have_skills.length === 0 && spec.title_variants.length === 0);
}
