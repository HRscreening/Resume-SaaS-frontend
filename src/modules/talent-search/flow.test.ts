import { describe, expect, it } from "vitest";
import { approveButton, legacyTarget, orderedSections, processingOutcome, processingSteps } from "./flow";
import type { TalentSearch, TemplatedJD } from "./types";

function search(over: Partial<TalentSearch> = {}): TalentSearch {
  return {
    id: "s1", status: "draft", provider_status: {}, jd_approved: false, jd_edited_since_approval: false,
    approval_missing: [], updated_at: "2026-11-30T10:00:00Z", ...over,
  } as TalentSearch;
}

describe("legacyTarget", () => {
  it("sends an approved search with results to candidates", () => {
    for (const status of ["sampled", "running", "completed", "stopped_no_credits", "done"] as const) {
      expect(legacyTarget(search({ status, jd_approved: true }))).toBe("candidates");
    }
  });
  it("sends everything else to the JD page", () => {
    expect(legacyTarget(search({ status: "completed", jd_approved: false }))).toBe("jd");
    expect(legacyTarget(search({ status: "draft", jd_approved: true }))).toBe("jd");
  });
});

describe("approveButton", () => {
  it("reads Approve and search before approval", () => {
    expect(approveButton(search())).toEqual({ enabled: true, label: "Approve and search", reason: null });
  });
  it("reads Approve changes after an edit following approval", () => {
    const b = approveButton(search({ jd_approved: true, jd_edited_since_approval: true }));
    expect(b.label).toBe("Approve changes and search again");
    expect(b.enabled).toBe(true);
  });
  it("is disabled while a search runs", () => {
    expect(approveButton(search({ status: "running" }))).toMatchObject({ enabled: false, reason: "A search is running" });
  });
  it("is disabled with the missing items", () => {
    const b = approveButton(search({ approval_missing: ["a role title", "a location or remote work"] }));
    expect(b).toMatchObject({ enabled: false, reason: "Still needed: a role title, a location or remote work" });
  });
});

describe("processingSteps", () => {
  it("names only working sources and lists the skipped one", () => {
    const steps = processingSteps(search({ status: "sampling", provider_status: { crustdata: "ok", coresignal: "unavailable" } }));
    expect(steps.map((s) => s.label)).toEqual(["Reading your JD", "Searching Crustdata", "Ranking candidates"]);
    expect(steps.map((s) => s.state)).toEqual(["done", "active", "waiting"]);
    expect(steps[1].unavailableSources).toEqual(["Coresignal"]);
  });
  it("lists nothing skipped when every source is ok", () => {
    const steps = processingSteps(search({ status: "sampling", provider_status: { crustdata: "ok", coresignal: "ok" } }));
    expect(steps[1]).toMatchObject({ label: "Searching Crustdata and Coresignal", unavailableSources: [] });
  });
  it("marks the step unavailable only when every source is down", () => {
    const steps = processingSteps(search({ status: "sampling", provider_status: { apollo: "degraded" } }));
    expect(steps[1]).toMatchObject({ state: "unavailable", unavailableSources: ["Apollo"] });
  });
  it("is all done once sampled, and treats legacy searching as in progress", () => {
    const done = processingSteps(search({ status: "sampled", provider_status: { apollo: "ok" } }));
    expect(done.map((s) => s.state)).toEqual(["done", "done", "done"]);
    const legacy = processingSteps(search({ status: "searching", provider_status: { apollo: "ok" } }));
    expect(legacy.map((s) => s.state)).toEqual(["done", "active", "waiting"]);
  });
});

describe("processingOutcome", () => {
  const now = new Date("2026-11-30T10:10:00Z");
  it("is ready once candidates exist", () => {
    for (const status of ["sampled", "running", "completed", "stopped_no_credits", "done"] as const) {
      expect(processingOutcome(search({ status }), now)).toBe("ready");
    }
  });
  it("fails on failed, or on sampling stale for over 20 minutes", () => {
    expect(processingOutcome(search({ status: "failed" }), now)).toBe("failed");
    expect(processingOutcome(search({ status: "searching", updated_at: "2026-11-30T09:49:00Z" }), now)).toBe("failed");
    expect(processingOutcome(search({ status: "sampling", updated_at: "2026-11-30T09:49:00Z" }), now)).toBe("failed");
  });
  it("waits on fresh sampling and other states", () => {
    expect(processingOutcome(search({ status: "sampling", updated_at: "2026-11-30T10:00:00Z" }), now)).toBe("wait");
    expect(processingOutcome(search({ status: "draft" }), now)).toBe("wait");
  });
});

describe("orderedSections", () => {
  it("sorts by order and drops empty sections", () => {
    const jd: TemplatedJD = {
      job_title: "Engineer",
      sections: [
        { order: 3, title: "C", bullets: ["x"] },
        { order: 2, title: "Empty", bullets: [] },
        { order: 1, title: "A", description: "intro", bullets: [] },
      ],
    };
    expect(orderedSections(jd).map((s) => s.title)).toEqual(["A", "C"]);
    expect(orderedSections(null)).toEqual([]);
  });
});
