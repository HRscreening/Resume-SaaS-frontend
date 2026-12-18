import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));

vi.mock("@/lib/api", () => ({
  request: requestMock,
  getAuthHeader: vi.fn(),
  API_BASE: "http://localhost:8000",
}));

vi.mock("@/lib/sessionHint", () => ({ clearSessionHint: vi.fn() }));

import { getScoredResumes } from "./screenings.api";

describe("getScoredResumes", () => {
  beforeEach(() => requestMock.mockReset());

  it.each([true, false, undefined])("posts the screening body to results with must-have filter %s", async (passed) => {
    requestMock.mockResolvedValue({ items: [], next_cursor: null, has_more: false });

    await getScoredResumes("screening-1", {
      screenQuery: "senior Python engineer",
      screenType: "Active",
      screenStage: ["Round 1"],
      screenMatch: ["strong"],
      screenMustHavePassed: passed,
      screenOverallScore: { min: 70 },
      sExp: { min: 5, max: 50 },
      screenSort: [{ field: "overall_score", direction: "desc" }],
    }, "cursor-2", 30);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/results?limit=30&cursor=cursor-2",
      {
        method: "POST",
        body: JSON.stringify({
          query: "senior Python engineer",
          type: "Active",
          stages: ["Round 1"],
          match: ["strong"],
          overall_score: { min: 70 },
          experience: { min: 5, max: 50 },
          must_have_passed: passed,
        }),
      },
    );
  });
});
