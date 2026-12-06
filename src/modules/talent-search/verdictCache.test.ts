import { describe, expect, it } from "vitest";
import { applyVerdict, verdictCountChange } from "./verdictCache";
import type { SearchResult } from "./types";

const row = (id: string, verdict: SearchResult["verdict"], reject_reason: string | null = null) =>
  ({ id, verdict, reject_reason }) as SearchResult;

describe("applyVerdict", () => {
  it("changes only the clicked row and keeps the reason only for a reject", () => {
    const rows = [row("a", "pending"), row("b", "rejected", "Too junior")];
    const next = applyVerdict(rows, "b", "shortlisted");
    expect(next.map((r) => [r.id, r.verdict, r.reject_reason])).toEqual([["a", "pending", null], ["b", "shortlisted", null]]);
    expect(applyVerdict(rows, "a", "rejected", "Wrong skills")[0].reject_reason).toBe("Wrong skills");
    expect(rows[1].verdict).toBe("rejected"); // the cached array is not mutated
  });
});

describe("verdictCountChange", () => {
  it("counts a decision once, whichever way it goes", () => {
    expect(verdictCountChange("pending", "shortlisted")).toBe(1);
    expect(verdictCountChange("shortlisted", "rejected")).toBe(0);
    expect(verdictCountChange("rejected", "pending")).toBe(-1);
    expect(verdictCountChange(undefined, "pending")).toBe(0);
  });
});
