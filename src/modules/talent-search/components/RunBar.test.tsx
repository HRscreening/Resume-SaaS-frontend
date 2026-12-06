import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { clampTarget, degradedNotices, runBarNotices, runProgressLabel } from "../logic";
import { RunBar } from "./RunBar";

const jobs = [{ id: "j1", title: "Frontend Engineer" }];
const base = { jobs, jobId: "", target: 20, search: { status: "sampled" as const, found_count: 0, target_count: 20, provider_status: {} }, pending: false, error: null, onJob: () => {}, onTarget: () => {}, onStart: () => {} };

describe("run bar copy", () => {
  it("words the out-of-credits stop and progress", () => {
    expect(runBarNotices({ status: "stopped_no_credits" as const, found_count: 3, target_count: 10, provider_status: {} }).credits).toBe("Out of credits: added 3 of 10.");
    expect(runBarNotices({ status: "completed" as const, found_count: 3, target_count: 10, provider_status: {} }).credits).toBeNull();
    expect(runProgressLabel(12, 20)).toBe("12 of 20 added");
  });
  it("names every degraded provider", () => {
    expect(degradedNotices({ crustdata: "unavailable", apollo: "ok" })).toEqual(["Crustdata unavailable, results from other sources"]);
    expect(degradedNotices({ apollo: "ok" })).toEqual([]);
  });
  it("clamps the target to 1 to 100", () => {
    expect([clampTarget(0), clampTarget(150), clampTarget(Number.NaN), clampTarget(42)]).toEqual([1, 100, 1, 42]);
  });
});

describe("RunBar", () => {
  it("disables Start without a job", () => {
    const html = renderToStaticMarkup(<RunBar {...base} />);
    expect(html).toMatch(/<button[^>]*\sdisabled=""[^>]*>Start run/);
  });
  it("enables Start once a job is chosen", () => {
    const html = renderToStaticMarkup(<RunBar {...base} jobId="j1" />);
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>Start run/);
  });
  it("offers a new job from the search's JD when the search has none, and can start without picking", () => {
    const html = renderToStaticMarkup(<RunBar {...base} newJobTitle="Senior Frontend Engineer" />);
    expect(html).toContain("New job: Senior Frontend Engineer");
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>Start run/);
  });
  it("shows the out-of-credits notice with a link to Usage", () => {
    const html = renderToStaticMarkup(<RunBar {...base} jobId="j1" search={{ ...base.search, status: "stopped_no_credits" as const, found_count: 3, target_count: 10 }} />);
    expect(html).toContain("Out of credits: added 3 of 10.");
    expect(html).toContain('href="/usage"');
  });
});

describe("RunBar after a run (finding 2 and 6)", () => {
  const done = { ...base.search, status: "completed" as const, found_count: 20, target_count: 20 };
  it("offers Run again, unlocked, once a run completed", () => {
    const html = renderToStaticMarkup(<RunBar {...base} jobId="j1" search={done} />);
    expect(html).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Run again/);
    expect(html).not.toMatch(/<select[^>]*\sdisabled=""/);
  });
  it("stays locked while a run is in progress unless it went stale", () => {
    const running = { ...base.search, status: "running" as const };
    expect(renderToStaticMarkup(<RunBar {...base} jobId="j1" search={running} />)).toMatch(/<select[^>]*\sdisabled=""/);
    expect(renderToStaticMarkup(<RunBar {...base} jobId="j1" search={running} stale />)).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Run again/);
  });
});
