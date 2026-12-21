import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock, requestFormDataMock } = vi.hoisted(() => ({
  requestMock: vi.fn(),
  requestFormDataMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  request: requestMock,
  requestFormData: requestFormDataMock,
  getAuthHeader: vi.fn(),
  API_BASE: "http://localhost:8000",
}));

vi.mock("@/lib/sessionHint", () => ({ clearSessionHint: vi.fn() }));

import { getScoredResumes, archiveResume, unarchiveResumeMulti, deleteResume, undeleteResume, undeleteResumeMulti, changeScreeningsStage } from "@/modules/screening/apis/screenings.api";
import { addNote, getNotes } from "@/modules/screening/apis/notes";

import { updateCandidateStage } from "@/modules/screening/apis/stages";
describe("getScoredResumes", () => {
  beforeEach(() => requestMock.mockReset());

  it.each([true, false, undefined])("posts the screening body to results with must-have filter %s", async (passed) => {
    requestMock.mockResolvedValue({ items: [], next_cursor: null, has_more: false });

    await getScoredResumes("screening-1", {
      screenQuery: "senior Python engineer",
      screenType: "Active",
      screenStage: ["Round 1"],
      screenMustHavePassed: passed,
      screenOverallScore: { operator: ">=", value: 70 },
      screenCriterionFilters: [{ category: "Technical Skills & Expertise", criterion: "Python", operator: ">=", value: 7 }],
      sExp: { min: 5, max: 50 },
      screenSort: [{ field: "overall_score", direction: "desc" }],
    }, "cursor-2", 30);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/application/scored?limit=30&cursor=cursor-2",
      {
        method: "POST",
        body: JSON.stringify({
          boundary: "job",
          screening_id: "screening-1",
          type: "Active",
          user_query: "senior Python engineer",
          experience: { min: 5, max: 50 },
          sort: [{ field: "overall_score", direction: "desc" }],
          stages: ["Round 1"],
          must_have_passed: passed,
          overall_score: { operator: ">=", value: 70 },
          criterion_filters: [{ category: "Technical Skills & Expertise", criterion: "Python", operator: ">=", value: 7 }],
        }),
      },
    );
  });
});

describe("application actions", () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestFormDataMock.mockReset();
  });

  it("sends application IDs to the archive, unarchive and delete routes", async () => {
    await archiveResume({ screeningId: "job-1", resumeId: "application-1" });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/archive", {
      method: "POST", body: JSON.stringify(["application-1"]),
    });
    await unarchiveResumeMulti({ screeningId: "job-1", resumeIds: ["application-1", "application-2"] });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/unarchive", {
      method: "POST", body: JSON.stringify(["application-1", "application-2"]),
    });
    await deleteResume({ screeningId: "job-1", resumeId: "application-1" });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/delete", {
      method: "DELETE", body: JSON.stringify(["application-1"]),
    });
  });

  it("restores individual and multiple deleted applications", async () => {
    await undeleteResume({ screeningId: "job-1", resumeId: "application-1" });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/undelete", {
      method: "POST", body: JSON.stringify(["application-1"]),
    });
    await undeleteResumeMulti({ screeningId: "job-1", resumeIds: ["application-1", "application-2"] });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/undelete", {
      method: "POST", body: JSON.stringify(["application-1", "application-2"]),
    });
  });

  it("reads and adds notes using the application ID", async () => {
    await getNotes("job-1", "application-1");
    expect(requestMock).toHaveBeenCalledWith("/api/v1/application/job-1/application-1/notes");

    await addNote("job-1", "application-1", "Follow up");
    const [path, form] = requestFormDataMock.mock.calls[0];
    expect(path).toBe("/api/v1/application/job-1/application-1/notes");
    expect(form.get("note")).toBe("Follow up");
  });

  it("updates application stages for both single and bulk actions", async () => {
    await updateCandidateStage("job-1", "application-1", "Shortlisted");
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/update-stage", {
      method: "POST", body: JSON.stringify({ application_ids: ["application-1"], new_stage: "Shortlisted" }),
    });
    await changeScreeningsStage({ screeningId: "job-1", resumeIds: ["application-1", "application-2"], newStage: "Shortlisted" });
    expect(requestMock).toHaveBeenLastCalledWith("/api/v1/application/job-1/update-stage", {
      method: "POST", body: JSON.stringify({ application_ids: ["application-1", "application-2"], new_stage: "Shortlisted" }),
    });
  });
});
