import { describe, expect, it } from "vitest";
import { formatScore, scoreExplanation } from "./scoreExplain";
import type { ScoreBreakdown } from "./types";

const breakdown: ScoreBreakdown = {
  scored_by: "ai",
  factors: [
    { key: "must_have_skills", label: "Must-have skills", weight: 40, points: 27, level: "2/3", reason: "2 of 3 with evidence, 1 missing" },
    { key: "location", label: "Location", weight: 10, points: 7, level: "country", reason: "In IN, not in Noida" },
  ],
};

describe("scoreExplanation", () => {
  it("lists each factor with its share of the weight and totals the points", () => {
    const out = scoreExplanation(breakdown);
    expect(out?.rows.map((r) => [r.label, r.points, r.weight, r.percent])).toEqual([
      ["Must-have skills", 27, 40, 68],
      ["Location", 7, 10, 70],
    ]);
    expect(out?.total).toBe(34);
    expect(out?.note).toBeNull();
  });
  it("says when the score came from profile rules because AI scoring failed", () => {
    expect(scoreExplanation({ ...breakdown, scored_by: "rules" })?.note).toMatch(/AI scoring was unavailable/);
  });
  it("returns null for results scored before breakdowns existed", () => {
    expect(scoreExplanation(null)).toBeNull();
    expect(scoreExplanation(undefined)).toBeNull();
    expect(scoreExplanation({ scored_by: "ai", factors: [] })).toBeNull();
  });
});

describe("formatScore", () => {
  it("always shows one decimal place so close scores read differently", () => {
    expect(formatScore(83.4)).toBe("83.4");
    expect(formatScore(40)).toBe("40.0");
  });
  it("totals one-decimal points without floating-point drift", () => {
    const out = scoreExplanation({
      scored_by: "ai",
      factors: [0.1, 0.2, 29.3, 17.6].map((points, i) => ({ key: `k${i}`, label: "x", weight: 40, points, level: "", reason: "" })),
    });
    expect(out?.total).toBe(47.2);
  });
});
