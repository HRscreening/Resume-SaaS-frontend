import { describe, it, expect, vi, beforeEach } from "vitest";
const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));
vi.mock("@/lib/api", () => ({ request: requestMock }));
import { getApplications } from "@/modules/screening/apis/getApplications";
import { applicationSearchSchema } from "@/modules/screening/types/searchSchema";

describe("getApplications", () => {
  beforeEach(() => requestMock.mockReset());

  it("uses the unified parsed endpoint with a maximum page size of 30", async () => {
    const page = { items: [], total_count: 42, has_more: true, next_cursor: "cursor" };
    requestMock.mockResolvedValue(page);
    expect(await getApplications({
      screening_id: "job-1", params: applicationSearchSchema.parse({}), cursor: null, limit: 100,
    })).toEqual(page);
    expect(requestMock).toHaveBeenCalledWith("/api/v1/application/parsed?limit=30", {
      method: "POST",
      body: JSON.stringify({ boundary: "job", screening_id: "job-1", application: { type: "Active" }, resume: {} }),
    });
  });

  it("preserves account-wide search criteria on subsequent pages", async () => {
    requestMock.mockResolvedValue({ items: [], total_count: 0, has_more: false, next_cursor: null });
    const params = applicationSearchSchema.parse({ appQuery: "LLB degree", appScope: "parsed" });
    await getApplications({ params, cursor: null });
    await getApplications({ params, cursor: "next page" });
    expect(requestMock.mock.calls[0][1].body).toBe(requestMock.mock.calls[1][1].body);
    expect(requestMock.mock.calls[1][0]).toBe("/api/v1/application/parsed?limit=30&cursor=next+page");
    expect(JSON.parse(requestMock.mock.calls[0][1].body)).toEqual({
      boundary: "account", application: { type: "Active" }, user_query: "LLB degree", user_defined_scope: "parsed", resume: {},
    });
  });
});
