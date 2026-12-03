import { describe, expect, it } from "vitest";
import {
  localDateTimeToIso,
  normalizeActivityTimeForApi,
  parseTimestampInput,
  resolveActivityPreset,
  resolveTimestampWindow,
} from "./activityTime";

describe("activity time ranges", () => {
  it("uses an exclusive next-day boundary for today", () => {
    const now = new Date(2026, 11, 3, 15, 30);
    const range = resolveActivityPreset("today", "scored", now);

    expect(range.time_min).toBe(new Date(2026, 11, 3).toISOString());
    expect(range.time_max).toBe(new Date(2026, 11, 4).toISOString());
  });

  it("uses local calendar boundaries for yesterday", () => {
    const now = new Date(2026, 11, 3, 15, 30);
    const range = resolveActivityPreset("yesterday", "parsed", now);

    expect(range.time_min).toBe(new Date(2026, 11, 2).toISOString());
    expect(range.time_max).toBe(new Date(2026, 11, 3).toISOString());
  });

  it("represents all time with two open boundaries", () => {
    expect(resolveActivityPreset("all-time", "voice")).toEqual({
      activity_type: "voice",
      time_min: null,
      time_max: null,
    });
  });

  it("omits time_max for rolling last-period presets", () => {
    const now = new Date("2026-12-03T12:00:00.000Z");

    for (const preset of [
      "last-hour",
      "last-24-hours",
      "last-7-days",
      "last-14-days",
      "last-30-days",
      "last-90-days",
      "last-180-days",
    ] as const) {
      const range = resolveActivityPreset(preset, "parsed", now);
      expect(range.time_min).toBeTruthy();
      expect(range).not.toHaveProperty("time_max");
    }
  });

  it("keeps the exclusive upper boundary for complete calendar periods", () => {
    const now = new Date(2026, 11, 3, 15, 30);
    expect(resolveActivityPreset("last-week", "scored", now).time_max).toBeTruthy();
    expect(resolveActivityPreset("last-month", "scored", now).time_max).toBeTruthy();
  });

  it("converts a datetime-local value to UTC", () => {
    expect(localDateTimeToIso("2026-12-03T10:15")).toBe(
      new Date(2026, 11, 3, 10, 15).toISOString(),
    );
  });

  it("normalizes every provided API boundary to UTC and preserves omitted boundaries", () => {
    const normalized = normalizeActivityTimeForApi({
      activity_type: "interview",
      time_min: "2026-12-03T10:15",
    });

    expect(normalized).toEqual({
      activity_type: "interview",
      time_min: new Date(2026, 11, 3, 10, 15).toISOString(),
    });
    expect(normalized?.time_min).toMatch(/Z$/);
  });
});

describe("timestamp windows", () => {
  it("accepts ISO and Unix-second timestamps", () => {
    const iso = "2026-12-02T18:24:34.000Z";
    expect(parseTimestampInput(iso)?.toISOString()).toBe(iso);
    expect(parseTimestampInput("1796235874")?.toISOString()).toBe(iso);
  });

  it("creates before, around, and after ranges", () => {
    const input = "2026-12-02T18:24:34.000Z";

    expect(resolveTimestampWindow(input, 5, "before", "scored")).toMatchObject({
      time_min: "2026-12-02T18:19:34.000Z",
      time_max: input,
    });
    expect(resolveTimestampWindow(input, 5, "around", "scored")).toMatchObject({
      time_min: "2026-12-02T18:19:34.000Z",
      time_max: "2026-12-02T18:29:34.000Z",
    });
    expect(resolveTimestampWindow(input, 5, "after", "scored")).toMatchObject({
      time_min: input,
      time_max: "2026-12-02T18:29:34.000Z",
    });
  });
});
