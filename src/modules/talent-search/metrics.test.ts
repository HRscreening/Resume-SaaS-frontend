import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, PROVIDERS, keepForSameSearch, rangeBounds, rateLabel, resultQuery, splitList, toggleItem } from "./metrics";

describe("resultQuery", () => {
  it("repeats skill keys and drops empty filters", () => {
    const q = resultQuery({ ...EMPTY_FILTERS, skills: ["React", "Node"], companies: ["Acme"], sort: "tenure" });
    expect(q.getAll("skill")).toEqual(["React", "Node"]);
    expect(q.getAll("company")).toEqual(["Acme"]);
    expect(q.get("sort")).toBe("tenure");
    expect(q.has("location")).toBe(false);
    expect(q.has("freshness")).toBe(false);
    expect(q.has("min_band")).toBe(false);
  });

  it("emits min_band only when a band is chosen", () => {
    expect(resultQuery({ ...EMPTY_FILTERS, minBand: "65" }).get("min_band")).toBe("65");
    expect(resultQuery(EMPTY_FILTERS).toString()).toBe("");
  });
});

describe("rateLabel", () => {
  it("reads No data yet for a missing rate or value", () => {
    expect(rateLabel(null)).toBe("No data yet");
    expect(rateLabel({ numerator: 0, denominator: 0, value: null })).toBe("No data yet");
  });

  it("formats a percentage with counts", () => {
    expect(rateLabel({ numerator: 21, denominator: 50, value: 0.42 })).toBe("42.0% (21 of 50)");
  });
});

describe("helpers", () => {
  it("splits comma lists, trimming and dropping empties", () => {
    expect(splitList(" Acme, ,Stripe ,")).toEqual(["Acme", "Stripe"]);
  });

  it("toggles without mutating", () => {
    const a = ["x"];
    expect(toggleItem(a, "y")).toEqual(["x", "y"]);
    expect(toggleItem(a, "x")).toEqual([]);
    expect(a).toEqual(["x"]);
  });

  it("computes ISO bounds N days back", () => {
    const now = new Date("2026-11-28T00:00:00.000Z");
    expect(rangeBounds(30, now)).toEqual({ start: "2026-10-29T00:00:00.000Z", end: "2026-11-28T00:00:00.000Z" });
  });
});

describe("keepForSameSearch", () => {
  const prev = [1, 2];
  it("keeps previous data within the same search", () => {
    expect(keepForSameSearch("a", prev, ["talent-search", "a", "results", "all", "x"])).toBe(prev);
  });
  it("drops it for a different search", () => {
    expect(keepForSameSearch("b", prev, ["talent-search", "a", "results", "all", "x"])).toBeUndefined();
  });
  it("drops it when there is no previous query", () => {
    expect(keepForSameSearch("a", prev, undefined)).toBeUndefined();
  });
});

describe("PROVIDERS", () => {
  it("lists every provider the backend can return, in priority order", () => {
    expect([...PROVIDERS]).toEqual(["internal", "crustdata", "coresignal", "apollo"]);
  });
});
