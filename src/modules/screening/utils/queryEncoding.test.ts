import { describe, it, expect } from "vitest";
import { buildApplicationFiltersBody, buildScreeningFiltersBody } from "./queryEncoding";
import { DEFAULT_MIN, DEFAULT_MAX, screeningSearchSchema } from "@/modules/screening/types/searchSchema";

describe("must-have screening filter", () => {
  it.each([true, false, null, undefined])("preserves the filter value %s in the request", (passed) => {
    const params = screeningSearchSchema.parse({ screenMustHavePassed: passed });
    const body = JSON.parse(JSON.stringify(buildScreeningFiltersBody(params)));
    expect(body.must_have_passed).toBe(passed);
  });
});

describe("overall score filter", () => {
  it.each(["=", "<>", ">", "<", ">=", "<="])("preserves operator %s and a zero score", (operator) => {
    const params = screeningSearchSchema.parse({ screenOverallScore: { operator, value: 0 } });
    expect(buildScreeningFiltersBody(params).overall_score).toEqual({ operator, value: 0 });
  });

  it.each([-1, 101])("omits an out-of-range score of %s", (value) => {
    const params = screeningSearchSchema.parse({ screenOverallScore: { operator: ">=", value } });
    expect(buildScreeningFiltersBody(params).overall_score).toBeUndefined();
  });
});

describe("criterion score filters", () => {
  it("serializes multiple rubric comparisons without legacy score filters", () => {
    const filters = [
      { category: "Technical Skills & Expertise", criterion: "Python", operator: ">=", value: 7 },
      { category: "Experience & Impact", criterion: "Impact", operator: "<>", value: 0 },
    ];
    const params = screeningSearchSchema.parse({
      screenCriterionFilters: filters,
      screenOverallScore: { operator: ">=", value: 70 },
      screenMatch: ["strong"],
      screenCategoryScores: { "Experience & Impact": { min: 7 } },
    });
    const body = buildScreeningFiltersBody(params);
    expect(body.criterion_filters).toEqual(filters);
    expect(body.overall_score).toEqual({ operator: ">=", value: 70 });
    expect(body).not.toHaveProperty("match");
    expect(body).not.toHaveProperty("category_scores");
  });

  it("omits empty criterion filters", () => {
    const params = screeningSearchSchema.parse({ screenCriterionFilters: [] });
    expect(buildScreeningFiltersBody(params).criterion_filters).toBeUndefined();
  });
});

/**
 * The experience range always has a value, because the schema defaults it so
 * the slider can render. Sending it unconditionally turned an untouched slider
 * into a filter: in production a job holding 44 resumes showed 3 candidates,
 * because the default capped experience at 20 years and the rest of the
 * applicants had longer careers.
 */
describe("experience range is only a filter once someone sets it", () => {
  it("omits exp when the range covers everything", () => {
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appExperience: { min: DEFAULT_MIN, max: DEFAULT_MAX },
    } as never);
    expect(body.exp).toBeUndefined();
  });

  it("sends exp once the range is narrowed", () => {
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appExperience: { min: 5, max: 12 },
    } as never);
    expect(body.exp).toEqual({ min: 5, max: 12 });
  });

  it("treats a raised floor as a real filter", () => {
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appExperience: { min: 10, max: DEFAULT_MAX },
    } as never);
    expect(body.exp).toEqual({ min: 10, max: DEFAULT_MAX });
  });

  it("applies the same rule to the screening tab", () => {
    const wide = buildScreeningFiltersBody({
      screenType: "Active",
      sExp: { min: DEFAULT_MIN, max: DEFAULT_MAX },
    } as never);
    expect(wide.exp).toBeUndefined();

    const narrowed = buildScreeningFiltersBody({
      screenType: "Active",
      sExp: { min: 0, max: 15 },
    } as never);
    expect(narrowed.exp).toEqual({ min: 0, max: 15 });
  });

  it("keeps a range that reaches the old 20 year cap as a real filter", () => {
    // Guards the fix itself: 20 must no longer read as "everything".
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appExperience: { min: 0, max: 20 },
    } as never);
    expect(body.exp).toEqual({ min: 0, max: 20 });
  });
});

describe("the slider can express a senior search", () => {
  it("reaches well past twenty years", () => {
    expect(DEFAULT_MAX).toBeGreaterThanOrEqual(40);
  });
});

describe("activity time request bodies", () => {
  it("sends null when applications have no activity filter", () => {
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appExperience: { min: DEFAULT_MIN, max: DEFAULT_MAX },
    } as never);

    expect(body.activity_time).toBeNull();
  });

  it("passes parsed activity time to get-applications", () => {
    const activity = {
      activity_type: "parsed" as const,
      time_min: "2026-12-01T00:00:00.000Z",
      time_max: "2026-12-02T00:00:00.000Z",
    };
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appActivityTime: activity,
    } as never);

    expect(body.activity_time).toEqual(activity);
  });

  it("never sends unsupported activity types to get-applications", () => {
    const body = buildApplicationFiltersBody({
      appType: "Active",
      appActivityTime: {
        activity_type: "voice",
        time_min: null,
        time_max: null,
      },
    } as never);

    expect(body.activity_time).toBeNull();
  });

  it("passes all supported result activity types", () => {
    for (const activity_type of ["parsed", "scored", "voice", "interview"] as const) {
      const body = buildScreeningFiltersBody({
        screenType: "Active",
        screenActivityTime: { activity_type, time_min: null, time_max: null },
      } as never);

      expect(body.activity_time).toEqual({ activity_type, time_min: null, time_max: null });
    }
  });
});
