import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getApplicationCandidateActivity,
  getCandidateActivity,
  getScreeningActivity,
  markApplicationCandidateActivityRead,
  markCandidateActivityRead,
} from "@/modules/screening/apis/activity";
import { uiSearchSchema } from "@/modules/screening/types/searchSchema";

const requestMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  request: requestMock,
}));

describe("candidate activity API", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ items: [], next_cursor: null, has_more: false });
  });

  it("loads the screening-wide feed with the default page size", async () => {
    await getScreeningActivity("screening-1");

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/activities?limit=50",
    );
  });

  it("passes the activity cursor when loading another candidate page", async () => {
    await getCandidateActivity("screening-1", "resume-1", 126);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/resumes/resume-1/activities?limit=50&cursor=126",
    );
  });

  it("marks only through the clicked activity", async () => {
    await markCandidateActivityRead("screening-1", "resume-1", 128);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/resumes/resume-1/activities/read",
      {
        method: "POST",
        body: JSON.stringify({ through_activity_id: 128 }),
      },
    );
  });

  it("loads a parsed application timeline from the screening-scoped endpoint", async () => {
    await getApplicationCandidateActivity("screening-1", "resume-1", 126);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/resumes/resume-1/activities?limit=50&cursor=126",
    );
  });

  it("marks parsed application activity using through_activity_id", async () => {
    await markApplicationCandidateActivityRead("screening-1", "resume-1", 128);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/screenings/screening-1/resumes/resume-1/activities/read",
      {
        method: "POST",
        body: JSON.stringify({ through_activity_id: 128 }),
      },
    );
  });

  it("accepts the job activity drawer and both candidate activity tabs", () => {
    expect(uiSearchSchema.parse({ activityOpen: 1 })).toMatchObject({ activityOpen: 1 });
    expect(uiSearchSchema.parse({ appId: "resume-1", infoTab: "activity" }))
      .toMatchObject({ appId: "resume-1", infoTab: "activity" });
    expect(uiSearchSchema.parse({ screenId: "resume-1", analysisTab: "activity" }))
      .toMatchObject({ screenId: "resume-1", analysisTab: "activity" });
  });
});
