import { describe, expect, it } from "vitest";
import { creditBreakdown, pipelineTotals } from "./dashboardStats";

describe("pipelineTotals", () => {
  it("adds each stage across jobs", () => {
    const totals = pipelineTotals([
      { parsed_cnt: 5, screened_cnt: 3, received_cnt: 10, processing_cnt: 1, failed_cnt: 1, voice_done_cnt: 2 },
      { parsed_cnt: 0, screened_cnt: 4, received_cnt: 4, processing_cnt: 0, failed_cnt: 0, voice_done_cnt: 1 },
    ]);

    expect(totals).toEqual({ jobs: 2, received: 14, readyToScreen: 5, screened: 7, processing: 1, failed: 1, voiceDone: 3 });
  });

  it("falls back to read + scored when an older API omits the new counts", () => {
    const totals = pipelineTotals([{ parsed_cnt: 2, screened_cnt: 3 }]);

    expect(totals.received).toBe(5);
    expect(totals.processing).toBe(0);
    expect(totals.voiceDone).toBe(0);
  });
});

describe("creditBreakdown", () => {
  it("lists features that cost credits, biggest first", () => {
    const rows = creditBreakdown({ voice_screen: "60.00", resume_scoring: 25, interview: 0 }, 85);

    expect(rows.map((r) => [r.key, r.credits])).toEqual([["voice_screen", 60], ["resume_scoring", 25]]);
  });

  it("shows credits used but not itemised as Other, so the lines add up", () => {
    const rows = creditBreakdown({ resume_scoring: 25 }, 40);

    expect(rows.at(-1)).toMatchObject({ key: "other", credits: 15 });
    expect(rows.reduce((sum, r) => sum + r.credits, 0)).toBe(40);
  });

  it("returns nothing to itemise when the API sends no breakdown", () => {
    expect(creditBreakdown(undefined, 40)).toEqual([]);
  });
});
