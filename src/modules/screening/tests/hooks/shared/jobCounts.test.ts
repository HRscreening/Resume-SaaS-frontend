import { describe, expect, it } from "vitest";
import { isJobBusy, toJobCounts } from "@/modules/screening/hooks/shared/jobCounts";

const counter = (key: string, value: number) => ({ key, label: key, value });

describe("toJobCounts", () => {
  it("reads each count by key", () => {
    const counts = toJobCounts([counter("resumes_total", 8), counter("screened", 7), counter("archived", 1), counter("voice_done", 2)]);

    expect(counts).toMatchObject({ resumesTotal: 8, screened: 7, archived: 1, voiceDone: 2, toScreen: 0 });
  });

  it("is null until the counts arrive, so the page shows nothing rather than zeros", () => {
    expect(toJobCounts(undefined)).toBeNull();
  });
});

describe("isJobBusy", () => {
  it("keeps refreshing while resumes are processing or a call is live", () => {
    expect(isJobBusy(toJobCounts([counter("processing", 3)]))).toBe(true);
    expect(isJobBusy(toJobCounts([counter("voice_active", 1)]))).toBe(true);
  });

  it("stops once everything has settled", () => {
    expect(isJobBusy(toJobCounts([counter("screened", 8), counter("failed", 1)]))).toBe(false);
    expect(isJobBusy(null)).toBe(false);
  });
});
