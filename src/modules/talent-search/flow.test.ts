import { describe, expect, it } from "vitest";
import { approveButton, carryJob, poolBackLink, isSearchBusy, isSearchLocked, legacyTarget, candidatesOpen, orderedSections, processingOutcome, processingSteps, specSummaryLine } from "./flow";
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
    expect(approveButton(search({ status: "running" }), FRESH)).toMatchObject({ enabled: false, reason: "A search is running" });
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

describe("processingOutcome with a stale running search", () => {
  const now = new Date("2026-11-30T10:30:00Z");
  it("sends a running search to candidates even when stale; that page shows the stale notice", () => {
    expect(processingOutcome(search({ status: "running", updated_at: "2026-11-30T09:00:00Z" }), now)).toBe("ready");
  });
  it("fails a preview that has not been updated for 20 minutes, by updated_at", () => {
    expect(processingOutcome(search({ status: "sampling", updated_at: "2026-11-30T10:09:00Z" }), now)).toBe("failed");
    expect(processingOutcome(search({ status: "sampling", updated_at: "2026-11-30T10:11:00Z" }), now)).toBe("wait");
  });
});

describe("specSummaryLine", () => {
  it("joins places and years, falling back to remote", () => {
    expect(specSummaryLine({ locations: [{ city: "Pune" }, { country: "India" }], min_years: 3, max_years: null, work_mode: "any" })).toBe("Pune, India · 3+ years");
    expect(specSummaryLine({ locations: [], min_years: 2, max_years: 5, work_mode: "remote" })).toBe("Remote · 2 to 5 years");
    expect(specSummaryLine({ locations: [], min_years: null, max_years: null, work_mode: "any" })).toBe("");
  });
});

const FRESH = Date.parse("2026-11-30T10:05:00Z");
const LATER = Date.parse("2026-11-30T10:25:00Z");

describe("isSearchLocked (N1)", () => {
  it("locks a fresh sampling search", () => {
    expect(isSearchLocked(search({ status: "sampling" }), FRESH)).toBe(true);
  });
  it("does not lock a stale sampling or running search, which the backend lets start again", () => {
    expect(isSearchLocked(search({ status: "sampling" }), LATER)).toBe(false);
    expect(isSearchLocked(search({ status: "running" }), LATER)).toBe(false);
  });
  it("never locks a settled search", () => {
    expect(isSearchLocked(search({ status: "sampled" }), FRESH)).toBe(false);
  });
  it("lets approve through when stale", () => {
    expect(approveButton(search({ status: "running" }), LATER).enabled).toBe(true);
    expect(approveButton(search({ status: "running" }), FRESH).enabled).toBe(false);
  });
});

describe("isSearchBusy (I4)", () => {
  it("is busy while sampling, searching or running, and only then", () => {
    for (const status of ["sampling", "searching", "running"] as const) expect(isSearchBusy(status)).toBe(true);
    for (const status of ["draft", "questions", "sampled", "completed", "failed", "done", "stopped_no_credits"] as const) {
      expect(isSearchBusy(status)).toBe(false);
    }
  });
  it("disables approve with the running reason for every busy status", () => {
    for (const status of ["sampling", "searching", "running"] as const) {
      expect(approveButton(search({ status }), FRESH)).toMatchObject({ enabled: false, reason: "A search is running" });
    }
  });
});

describe("approveButton with a missing JD (I3)", () => {
  it("lists the job description first in Still needed", () => {
    const b = approveButton(search({ approval_missing: ["a job description", "a role title"] }));
    expect(b).toMatchObject({ enabled: false, reason: "Still needed: a job description, a role title" });
  });
});

describe("candidatesOpen", () => {
  it("opens the candidates page only when approved and not edited since approval", () => {
    expect(candidatesOpen(search({ jd_approved: true, jd_edited_since_approval: false }))).toBe(true);
    expect(candidatesOpen(search({ jd_approved: true, jd_edited_since_approval: true }))).toBe(false);
    expect(candidatesOpen(search({ jd_approved: false }))).toBe(false);
  });
});

describe("carryJob (I6)", () => {
  it("keeps the job param in a navigation search object and drops an empty one", () => {
    expect(carryJob("j1")).toEqual({ job: "j1" });
    expect(carryJob(undefined)).toEqual({});
    expect(carryJob("")).toEqual({});
  });
});

describe("poolBackLink", () => {
  it("goes back to the search's candidates when opened from one, else to Find candidates, keeping the job", () => {
    expect(poolBackLink("s1", "j1")).toEqual({ label: "Back to candidates", to: "/talent-search/$id/candidates", params: { id: "s1" }, search: { job: "j1" } });
    expect(poolBackLink(undefined, "j1")).toEqual({ label: "Back to Find candidates", to: "/talent-search", search: { job: "j1" } });
    expect(poolBackLink(undefined, undefined).search).toEqual({});
  });
});
