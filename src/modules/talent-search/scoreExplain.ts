import type { ScoreBreakdown } from "./types";

export interface ScoreRow {
  key: string;
  label: string;
  points: number;
  weight: number;
  percent: number;
  reason: string;
}

export interface ScoreExplanation {
  rows: ScoreRow[];
  total: number;
  note: string | null;
}

const RULES_NOTE =
  "AI scoring was unavailable for this person. Skills, years and location are read from the profile; role and recency were not rated and count as half. People scored this way are listed after the ones the AI scored.";

/** Scores carry one decimal place; always show it so 83.4 and 83.0 read as different people. */
export function formatScore(score: number): string {
  return score.toFixed(1);
}

/** Rows for the drawer's "Why this score" section, or null when the result has no breakdown. */
export function scoreExplanation(breakdown: ScoreBreakdown | null | undefined): ScoreExplanation | null {
  if (!breakdown || breakdown.factors.length === 0) return null;
  const rows = breakdown.factors.map((f) => ({
    key: f.key,
    label: f.label,
    points: f.points,
    weight: f.weight,
    percent: f.weight > 0 ? Math.round((100 * f.points) / f.weight) : 0,
    reason: f.reason,
  }));
  return {
    rows,
    total: rows.reduce((sum, r) => sum + Math.round(r.points * 10), 0) / 10, // in tenths: no float drift
    note: breakdown.scored_by === "rules" ? RULES_NOTE : null,
  };
}
