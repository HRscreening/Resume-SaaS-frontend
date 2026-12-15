import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));

vi.mock("@/lib/api", () => ({
  request: requestMock,
}));

import { getCandidatesFromRepository } from "./CandidateRepository";

describe("getCandidatesFromRepository", () => {
  beforeEach(() => requestMock.mockReset());

  const params = {
    page: 1,
    page_size: 30,
    search: "",
    stage: [],
    match: [],
    sort: [],
  };

  it("returns candidate rows with pagination metadata and omits the first-page cursor", async () => {
    requestMock.mockResolvedValue({
      items: [],
      next_cursor: "cursor-next",
      has_more: true,
      total_candidates: 48,
    });

    await expect(getCandidatesFromRepository(params)).resolves.toEqual({
      items: [],
      next_cursor: "cursor-next",
      has_more: true,
      total_candidates: 48,
    });
    expect(requestMock).toHaveBeenCalledWith("/api/v1/candidates/?page_size=30", {
      method: "GET",
    });
  });

  it("sends a next cursor without a page parameter", async () => {
    requestMock.mockResolvedValue({
      items: [],
      next_cursor: null,
      has_more: true,
      total_candidates: 48,
    });

    await getCandidatesFromRepository(params, "cursor-next");

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/candidates/?cursor=cursor-next&page_size=30",
      { method: "GET" },
    );
  });
});
