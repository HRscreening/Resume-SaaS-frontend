import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { clampTarget, degradedNotices, runBarNotices, runProgressLabel, showsFullRun } from "../logic";
import { RunBar } from "./RunBar";

const base = { jobTitle: "Frontend Engineer", jobIsNew: false, target: 20, search: { status: "sampled" as const, found_count: 0, target_count: 20, provider_status: {} }, pending: false, error: null, onTarget: () => {}, onStart: () => {} };

describe("run bar copy", () => {
  it("words the out-of-credits stop and progress", () => {
    expect(runBarNotices({ status: "stopped_no_credits" as const, found_count: 3, target_count: 10, provider_status: {} }).credits).toBe("Out of credits: added 3 of 10.");
    expect(runBarNotices({ status: "completed" as const, found_count: 3, target_count: 10, provider_status: {} }).credits).toBeNull();
    expect(runProgressLabel(12, 20)).toBe("12 of 20 added");
  });
  it("warns once about degraded sources without naming them", () => {
    expect(degradedNotices({ crustdata: "unavailable", apollo: "ok" })).toEqual(["Some sources were unavailable, so you may see fewer candidates."]);
    expect(degradedNotices({ apollo: "ok" })).toEqual([]);
  });
  it("clamps the target to 1 to 100", () => {
    expect([clampTarget(0), clampTarget(150), clampTarget(Number.NaN), clampTarget(42)]).toEqual([1, 100, 1, 42]);
  });
});

describe("RunBar", () => {
  it("names the search's own job, offers no other, and can start at once", () => {
    const html = renderToStaticMarkup(<RunBar {...base} jobTitle="Senior Frontend Engineer" jobIsNew />);
    expect(html).toContain("Senior Frontend Engineer");
    expect(html).toContain("This job is created when the run starts.");
    expect(html).not.toContain("<select");
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>Start run/);
  });
  it("shows the out-of-credits notice with a link to Usage", () => {
    const html = renderToStaticMarkup(<RunBar {...base} search={{ ...base.search, status: "stopped_no_credits" as const, found_count: 3, target_count: 10 }} />);
    expect(html).toContain("Out of credits: added 3 of 10.");
    expect(html).toContain('href="/usage"');
  });
});

describe("RunBar after a run (finding 2 and 6)", () => {
  const done = { ...base.search, status: "completed" as const, found_count: 20, target_count: 20 };
  it("offers Run again, unlocked, once a run completed", () => {
    const html = renderToStaticMarkup(<RunBar {...base} search={done} />);
    expect(html).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Run again/);
    expect(html).not.toMatch(/<input[^>]*\sdisabled=""/);
  });
  it("offers Run again with the results after a full run failed, not after a failed sample", () => {
    const failed = { ...base.search, status: "failed" as const, found_count: 5 };
    expect(renderToStaticMarkup(<RunBar {...base} search={failed} />)).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Run again/);
    expect(showsFullRun("failed", "job-1")).toBe(true);
    expect(showsFullRun("failed", null)).toBe(false);
    expect(showsFullRun("sampled", "job-1")).toBe(false);
  });
  it("stays locked while a run is in progress unless it went stale", () => {
    const running = { ...base.search, status: "running" as const };
    expect(renderToStaticMarkup(<RunBar {...base} search={running} />)).toMatch(/<input[^>]*\sdisabled=""/);
    expect(renderToStaticMarkup(<RunBar {...base} search={running} stale />)).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Run again/);
  });
});
