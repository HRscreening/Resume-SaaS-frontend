import { describe, it, expect } from "vitest";
import { buildApplicationSearchBody, buildAdvancedSearchFiltersBody, buildApplicationFiltersBody, buildScreeningFiltersBody } from "@/modules/screening/utils/queryEncoding";
import { DEFAULT_MIN, DEFAULT_MAX, screeningSearchSchema, applicationSearchSchema } from "@/modules/screening/types/searchSchema";

describe("must-have screening filter", () => {
  it.each([true, false, undefined])("preserves the filter value %s in the request", (passed) => {
    const params = screeningSearchSchema.parse({ screenMustHavePassed: passed });
    const body = JSON.parse(JSON.stringify(buildScreeningFiltersBody(params)));
    expect(body.must_have_passed).toBe(passed);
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

describe("advanced screening search request bodies", () => {
  it("sends only fields supported by results-new", () => {
    const body = buildAdvancedSearchFiltersBody({
      screenQuery: "  senior Python engineer  ",
      screenType: "Archived",
      screenStage: ["Round 1"],
      screenMatch: ["strong", "potential"],
      screenOverallScore: { min: 70 },
      sExp: { min: 5, max: DEFAULT_MAX },
      sSkills: "Python",
      sCurrentCompany: "Acme",
      screenCategoryScores: { Communication: { min: 8 } },
      screenSort: [{ field: "candidate_name", direction: "asc" }],
    } as never);

    expect(body).toEqual({
      query: "senior Python engineer",
      type: "Archived",
      stages: ["Round 1"],
      match: ["strong", "potential"],
      overall_score: { min: 70, max: undefined },
      experience: { min: 5, max: DEFAULT_MAX },
    });
    expect(body).not.toHaveProperty("skills");
    expect(body).not.toHaveProperty("category_scores");
    expect(body).not.toHaveProperty("sort");
  });

  it("omits a blank query and the default experience range", () => {
    const body = buildAdvancedSearchFiltersBody({
      screenQuery: "   ",
      screenType: "Active",
      sExp: { min: DEFAULT_MIN, max: DEFAULT_MAX },
    } as never);

    expect(body).toEqual({
      query: undefined,
      type: "Active",
      stages: undefined,
      match: undefined,
      overall_score: undefined,
      experience: undefined,
    });
  });
});

describe("unified application search", () => {
  it("loads the default active job table without AI or metadata filters", () => {
    for (const params of [applicationSearchSchema.parse({}), screeningSearchSchema.parse({})]) {
      expect(JSON.parse(JSON.stringify(buildApplicationSearchBody(params, "job-1")))).toEqual({
        boundary: "job", screening_id: "job-1", application: { type: "Active" }, resume: {},
        ...("screenType" in params ? { score: {} } : {}),
      });
    }
  });

  it("supports an account-wide automatic semantic search", () => {
    expect(JSON.parse(JSON.stringify(buildApplicationSearchBody(screeningSearchSchema.parse({
      screenQuery: " Experienced legal associates ",
    }))))).toEqual({
      boundary: "account", application: { type: "Active" }, resume: {}, score: {}, user_query: "Experienced legal associates",
    });
  });

  it("combines targeted semantic search with metadata, score filters and ordering", () => {
    const request = buildApplicationSearchBody(screeningSearchSchema.parse({
      screenQuery: "Negotiated MSAs",
      screenScope: "interview",
      screenStage: ["Shortlisted"],
      screenMatch: ["strong"],
      screenMustHavePassed: false,
      sExp: { min: 2 },
      sCurrentCompany: "Acme",
      screenCategoryScores: { "Legal drafting": { min: 8 } },
      screenOverallScore: { min: 70, max: 100 },
      screenActivityTime: { activity_type: "interview", time_min: "2026-12-01T12:00:00+05:30" },
      screenSort: [{ field: "overall_score", direction: "asc" }],
    }), "job-1");
    expect(JSON.parse(JSON.stringify(request))).toEqual({
      boundary: "job", screening_id: "job-1", application: { type: "Active", stage: ["Shortlisted"] },
      user_query: "Negotiated MSAs", user_defined_scope: "interview",
      resume: { exp: { min: 2 }, company: "Acme" },
      activity_time: { activity_type: "interview", time_min: "2026-12-01T06:30:00.000Z" },
      sort: [{ field: "overall_score", direction: "asc" }],
      score: { must_have: false, overall_score: { min: 70, max: 100 }, category_score: { "Legal drafting": { min: 8 } } },
    });
  });

  it("omits removed resume content filters and unsupported activity from parsed searches", () => {
    const request = buildApplicationSearchBody(applicationSearchSchema.parse({
      appQuery: "LLB graduate", appScope: "parsed", skills: "drafting",
      appActivityTime: { activity_type: "voice", time_min: "2026-12-01T00:00:00Z" },
      appStages: ["Applied"],
    }), "job-1");
    expect(JSON.parse(JSON.stringify(request))).toEqual({
      boundary: "job", screening_id: "job-1", application: { type: "Active", stage: ["Applied"] }, resume: {},
      user_query: "LLB graduate", user_defined_scope: "parsed",
    });
  });
});
