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
  it("shows the out-of-credits notice with a link to Usage", () => {
    const html = renderToStaticMarkup(<RunBar {...base} jobId="j1" search={{ ...base.search, status: "stopped_no_credits" as const, found_count: 3, target_count: 10 }} />);
    expect(html).toContain("Out of credits: added 3 of 10.");
    expect(html).toContain('href="/usage"');
  });
});
