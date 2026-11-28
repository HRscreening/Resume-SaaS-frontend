import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { ReadOnlyError } from "@/lib/accountSession";
import {
  STALE_NOTICE, STALE_SEARCH_AFTER_MS, actionErrorText, canPressStart, chatPayload, errorText, isStale, parseTarget,
  revealMessage, runButtonLabel, shouldPoll, verdictsDiscarded,
} from "./logic";
import type { SearchResult } from "./types";

const NOW = Date.parse("2026-11-28T12:00:00Z");
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

describe("action errors (finding 1)", () => {
  it("shows the first action error even when an older upload error exists", () => {
    expect(actionErrorText([null, undefined, new ApiError(409, "a search is already running")])).toBe("a search is already running");
    expect(actionErrorText([null, null])).toBeNull();
  });
});

describe("errorText", () => {
  it("maps only the feature-flag 404 to the not-enabled copy", () => {
    expect(errorText(new ApiError(404, "Not found"))).toBe("Candidate search is not enabled for this account yet.");
    expect(errorText(new ApiError(404, "Screening not found"))).toBe("Screening not found");
    expect(errorText(new ApiError(404, "Search not found"))).toBe("Search not found");
  });
});

describe("starting another run (finding 2)", () => {
  it("allows a run from sampled, completed or out-of-credits", () => {
    for (const status of ["sampled", "completed", "stopped_no_credits"]) expect(canPressStart("j1", status, false)).toBe(true);
    expect(canPressStart("j1", "running", false)).toBe(false);
    expect(canPressStart("", "completed", false)).toBe(false);
    expect(canPressStart("j1", "completed", true)).toBe(false);
  });
  it("labels the button Run again once a run happened", () => {
    expect(runButtonLabel("sampled")).toBe("Start run");
    expect(runButtonLabel("completed")).toBe("Run again");
    expect(runButtonLabel("stopped_no_credits")).toBe("Run again");
    expect(runButtonLabel("running", true)).toBe("Run again");
  });
});

describe("lost runs (finding 3)", () => {
  it("treats an in-flight search past the backend window as settled", () => {
    expect(STALE_SEARCH_AFTER_MS).toBe(20 * 60 * 1000);
    expect(isStale("running", minutesAgo(21), NOW)).toBe(true);
    expect(isStale("sampling", minutesAgo(21), NOW)).toBe(true);
    expect(isStale("searching", minutesAgo(21), NOW)).toBe(true);
    expect(isStale("running", minutesAgo(5), NOW)).toBe(false);
    expect(isStale("completed", minutesAgo(60), NOW)).toBe(false);
    expect(isStale("running", null, NOW)).toBe(false);
  });
  it("stops polling a stale run and words the notice without an em-dash", () => {
    expect(shouldPoll("running", NOW, undefined, minutesAgo(21))).toBe(false);
    expect(shouldPoll("running", NOW, undefined, minutesAgo(1))).toBe(true);
    expect(STALE_NOTICE).toBe("This is taking longer than usual. You can start it again.");
    expect(STALE_NOTICE).not.toContain("—");
  });
  it("lets a stale run be started again", () => {
    expect(canPressStart("j1", "running", false, true)).toBe(true);
    expect(canPressStart("j1", "sampling", false, true)).toBe(true);
  });
});

describe("verdicts that no longer count (finding 4)", () => {
  const row = (verdict: SearchResult["verdict"]) => ({ verdict });
  it("shows when the sample has more verdicts than the server counts", () => {
    const rows = [row("shortlisted"), row("rejected"), row("shortlisted"), row("pending")];
    expect(verdictsDiscarded(rows, 0, false)).toBe(true);
    expect(verdictsDiscarded(rows, 3, false)).toBe(false);
    expect(verdictsDiscarded(rows, 0, true)).toBe(false);
    expect(verdictsDiscarded([row("pending")], 0, false)).toBe(false);
  });
});

describe("target field (finding 6)", () => {
  it("keeps an empty or invalid entry invalid and clamps a number", () => {
    expect(parseTarget("")).toBeNull();
    expect(parseTarget("  ")).toBeNull();
    expect(parseTarget("abc")).toBeNull();
    expect(parseTarget("50")).toBe(50);
    expect(parseTarget("150")).toBe(100);
    expect(parseTarget("0")).toBe(1);
  });
});

describe("minor fixes", () => {
  it("truncates a very long job description before sending", () => {
    const long = "x".repeat(25_000);
    expect(chatPayload(long, false).jd_text).toHaveLength(20_000);
  });
  it("passes through any Error's message on reveal, including read-only", () => {
    expect(revealMessage(new ReadOnlyError())).toBe("This account has read-only access and cannot make changes.");
  });
  it("shows the server's retry message on a reveal conflict", () => {
    expect(revealMessage(new ApiError(409, "Contact lookup is unavailable right now. Please try again shortly.")))
      .toBe("Contact lookup is unavailable right now. Please try again shortly.");
  });
});
