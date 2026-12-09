import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { avatarState, buildAnswers, formatMonths, isNoContactData, lastCheckedLabel, poolEntryToResult, providerNotice, sourcesLabel } from "./logic";
import type { ClarifyingQuestion } from "./types";

describe("avatarState", () => {
  it("shows the photo when present and not failed", () => {
    expect(avatarState("Asha Rao", "https://x/p.jpg", false)).toEqual({ kind: "img", initials: "AR" });
  });
  it("falls back to initials after an image error", () => {
    expect(avatarState("Asha Rao", "https://x/p.jpg", true)).toEqual({ kind: "initials", initials: "AR" });
  });
  it("uses initials without a photo and ignores masked surname characters", () => {
    expect(avatarState("Neha Ku***r", null, false)).toEqual({ kind: "initials", initials: "NK" });
  });
  it("renders a blank tile with no name", () => {
    expect(avatarState(null, null, false)).toEqual({ kind: "blank", initials: "" });
  });
});

describe("buildAnswers", () => {
  const questions: ClarifyingQuestion[] = [
    { field: "locations", question: "Where?", allow_other: true, options: [{ id: "o1", label: "Noida", description: "", patch: {} }] },
    { field: "min_years", question: "Years?", allow_other: true, options: [{ id: "o2", label: "5-8 years", description: "", patch: {} }] },
  ];
  it("sends the chosen option or the typed other text", () => {
    expect(buildAnswers(questions, { locations: { optionId: "o1" }, min_years: { other: " 6 years " } })).toEqual([
      { field: "locations", option_id: "o1" },
      { field: "min_years", other_text: "6 years" },
    ]);
  });
  it("skips unanswered questions and blank other text", () => {
    expect(buildAnswers(questions, { min_years: { other: "  " } })).toEqual([]);
  });
});

describe("formatMonths", () => {
  it.each([[86, "7y 2m"], [12, "1y"], [5, "5m"], [0, "0m"]])("formats %i months as %s", (months, text) => {
    expect(formatMonths(months)).toBe(text);
  });
});

describe("providerNotice", () => {
  it("warns without naming the vendor", () => {
    expect(providerNotice({ crustdata: "ok", apollo: "unavailable" })).toBe("Some sources were unavailable, so you may see fewer candidates.");
  });
  it("is empty when all sources answered", () => {
    expect(providerNotice({ crustdata: "ok" })).toBe("");
  });
});

describe("search lifecycle helpers", () => {
  it("refreshes results only when a run finishes", async () => {
    const { finishedRun } = await import("./logic");
    expect(finishedRun("searching", "done")).toBe(true);
    expect(finishedRun("searching", "failed")).toBe(true);
    expect(finishedRun("done", "done")).toBe(false);
    expect(finishedRun(undefined, "done")).toBe(false);
  });

  it("stops polling once the run's time cap passes", async () => {
    const { shouldPoll } = await import("./logic");
    expect(shouldPoll("searching", 1_000, 5_000)).toBe(true);
    expect(shouldPoll("searching", 6_000, 5_000)).toBe(false);
    expect(shouldPoll("searching", 6_000, undefined)).toBe(true);
    expect(shouldPoll("done", 1_000, 5_000)).toBe(false);
  });
});

describe("polling across the sample and full run", () => {
  it("polls a running search for as long as it runs, but caps a sample", async () => {
    const { shouldPoll, finishedRun } = await import("./logic");
    expect(shouldPoll("running", 9_999_999, 5_000)).toBe(true);
    expect(shouldPoll("sampling", 1_000, 5_000)).toBe(true);
    expect(shouldPoll("sampling", 6_000, 5_000)).toBe(false);
    expect(shouldPoll("sampled", 1_000, 5_000)).toBe(false);
    expect(finishedRun("sampling", "sampled")).toBe(true);
    expect(finishedRun("running", "completed")).toBe(true);
    expect(finishedRun("running", "stopped_no_credits")).toBe(true);
    expect(finishedRun("sampled", "sampled")).toBe(false);
  });
});

describe("lastCheckedLabel", () => {
  it("names the date and handles missing or invalid dates", () => {
    expect(lastCheckedLabel("2026-09-05T23:59:00Z")).toBe("Last checked 5 Sep 2026");
    expect(lastCheckedLabel(null)).toBe("Not checked yet");
    expect(lastCheckedLabel("nonsense")).toBe("Not checked yet");
  });
});

describe("sourcesLabel", () => {
  it("hides vendors behind one label and keeps your own resumes distinct", () => {
    expect(sourcesLabel(["crustdata", "apollo"])).toBe("HireSort talent network");
    expect(sourcesLabel(["internal", "prospeo"])).toBe("Your resumes + HireSort talent network");
  });
});

describe("isNoContactData", () => {
  it("is true only for the 404 no-data reveal response", () => {
    expect(isNoContactData(new ApiError(404, "No contact data available"))).toBe(true);
    expect(isNoContactData(new ApiError(404, "Not found"))).toBe(false);
    expect(isNoContactData(new ApiError(402, "No contact data available"))).toBe(false);
    expect(isNoContactData(null)).toBe(false);
  });
});

describe("poolEntryToResult carries the drawer extras", () => {
  it("keeps masked contacts, verdicts, photo and sources", () => {
    const r = poolEntryToResult({
      entry_id: "e1", added_at: null, result_id: null, score: 7, fit_band: "good", summary: null, verdict: null,
      prospect_id: "p1", full_name: "Asha Rao", headline: null, current_title: null, current_company: null, location: null,
      linkedin_url: null, freshness: "fresh", contact_revealed: false, status: "new", search_id: "s1",
      skill_verdicts: { Go: { verdict: "yes", evidence: "x" } }, must_have_skills: ["Go"], photo_url: "https://x/p.jpg",
      sources: ["crustdata"], email_masked: "a***@acme.com", phone_masked: "******1234", refreshed_at: "2026-11-20T09:30:00Z", outreach: null,
    });
    expect(r.email_masked).toBe("a***@acme.com");
    expect(r.phone_masked).toBe("******1234");
    expect(r.photo_url).toBe("https://x/p.jpg");
    expect(r.sources).toEqual(["crustdata"]);
    expect(r.refreshed_at).toBe("2026-11-20T09:30:00Z");
    expect(r.skill_verdicts.Go.verdict).toBe("yes");
  });
});
