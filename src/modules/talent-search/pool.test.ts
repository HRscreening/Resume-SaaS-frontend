import { describe, expect, it } from "vitest";
import { MANUAL_POOL_STATUSES, MAX_BULK_STATUS, POOL_STATUSES, addRevealBatch, applyInChunks, chunk, filterPool, poolSkillColumns, revealCost, revealPlan, revealSummary } from "./pool";
import type { PoolEntry } from "./types";

function make(over: Partial<PoolEntry>): PoolEntry {
  return {
    entry_id: "e", added_at: null, result_id: null, score: 70, fit_band: null, summary: null, verdict: null, prospect_id: "p",
    full_name: "A", headline: null, current_title: null, current_company: "Acme", location: "Noida", linkedin_url: null,
    freshness: "fresh", contact_revealed: false, email_masked: null, phone_masked: null, status: "new", search_id: null,
    skill_verdicts: {}, must_have_skills: [], photo_url: null, sources: [], refreshed_at: null, outreach: null, ...over,
  };
}

describe("poolSkillColumns", () => {
  it("dedupes in first-seen order and caps at 6", () => {
    const rows = [
      make({ must_have_skills: ["React", "SQL", "Go"] }),
      make({ must_have_skills: ["SQL", "Rust", "AWS", "Kafka", "Redis", "Docker"] }),
    ];
    expect(poolSkillColumns(rows)).toEqual(["React", "SQL", "Go", "Rust", "AWS", "Kafka"]);
  });
});

describe("filterPool", () => {
  const rows = [
    make({ entry_id: "hi", score: 85.2, current_company: "Acme Corp", location: "Noida, India" }),
    make({ entry_id: "mid", score: 72.0, current_company: "Globex", location: "Pune" }),
    make({ entry_id: "none", score: null, current_company: null, location: null }),
  ];
  const none = { company: "", location: "", band: 0 };
  it("80+ hides a 72.0 row and unscored rows", () => {
    expect(filterPool(rows, { ...none, band: 80 }).map((r) => r.entry_id)).toEqual(["hi"]);
    expect(filterPool(rows, { ...none, band: 65 }).map((r) => r.entry_id)).toEqual(["hi", "mid"]);
  });
  it("Any keeps unscored rows", () => {
    expect(filterPool(rows, none)).toHaveLength(3);
  });
  it("company and location are case-insensitive substring any-of", () => {
    expect(filterPool(rows, { ...none, company: "acme, initech" }).map((r) => r.entry_id)).toEqual(["hi"]);
    expect(filterPool(rows, { ...none, location: "PUNE" }).map((r) => r.entry_id)).toEqual(["mid"]);
  });
});

describe("revealCost", () => {
  it("charges 2 only for rows not yet revealed", () => {
    expect(revealCost([make({}), make({ contact_revealed: true }), make({})])).toBe(4);
    expect(revealCost([make({ contact_revealed: true })])).toBe(0);
  });
});

describe("system pool statuses", () => {
  it("lists invited and applied after shortlisted", () => {
    expect(POOL_STATUSES).toEqual(["new", "shortlisted", "invited", "applied", "contacted", "rejected"]);
  });
  it("never offers invited or applied as a manual target", () => {
    expect(MANUAL_POOL_STATUSES).not.toContain("invited");
    expect(MANUAL_POOL_STATUSES).not.toContain("applied");
  });
});

describe("revealSummary", () => {
  it("reports found, uncharged no-data and failures", () => {
    expect(revealSummary({ total: 5, found: 3, noData: 2, failed: 0, failure: null }))
      .toBe("Found 3 of 5. 2 had no contact data, and were not charged.");
    expect(revealSummary({ total: 3, found: 1, noData: 0, failed: 2, failure: "Not enough credits" }))
      .toBe("Found 1 of 3. 2 could not be checked: Not enough credits");
  });
});

describe("revealPlan", () => {
  it("is a snapshot: later refetches that mark rows revealed do not change it", () => {
    const rows = [make({ entry_id: "a" }), make({ entry_id: "b" }), make({ entry_id: "c", contact_revealed: true })];
    const plan = revealPlan(rows);
    const after = rows.map((r) => ({ ...r, contact_revealed: true }));
    expect(revealPlan(after).count).toBe(0);
    expect(plan).toMatchObject({ count: 2, credits: 4 });
    expect(plan.entries.map((e) => e.entry_id)).toEqual(["a", "b"]);
  });
});

describe("chunk", () => {
  it("splits into groups of at most the size, keeping order", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe("applyInChunks", () => {
  const ids = Array.from({ length: MAX_BULK_STATUS * 2 + 5 }, (_, i) => `e${i}`);

  it("sends sequential chunks of at most 200 and sums the updates", async () => {
    const sizes: number[] = [];
    const updated = await applyInChunks(ids, async (part) => { sizes.push(part.length); return { updated: part.length }; });
    expect(sizes).toEqual([200, 200, 5]);
    expect(updated).toBe(405);
  });

  it("stops at the failing chunk and says how many were updated", async () => {
    let calls = 0;
    const send = async (part: string[]) => {
      calls += 1;
      if (calls === 2) throw new Error("Server down");
      return { updated: part.length };
    };
    await expect(applyInChunks(ids, send)).rejects.toThrow("Updated 200 of 405 before an error: Server down");
    expect(calls).toBe(2);
  });
});

describe("addRevealBatch", () => {
  it("sums server batches and counts unsent people as not checked when one stops", () => {
    const start = { total: 120, found: 0, noData: 0, failed: 0, failure: null };
    const first = addRevealBatch(start, { total: 50, found: 48, no_data: 2, failed: 0, failure: null }, 70);
    expect(first).toEqual({ total: 120, found: 48, noData: 2, failed: 0, failure: null });
    const second = addRevealBatch(first, { total: 50, found: 10, no_data: 0, failed: 40, failure: "Out of credits" }, 20);
    expect(second).toEqual({ total: 120, found: 58, noData: 2, failed: 60, failure: "Out of credits" });
  });
});
