import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {
    constructor(public status: number, message: string) { super(message); }
  },
}));

import { ApiError } from "@/lib/api";
import { collectApplicationPages } from "@/modules/screening/apis/collectApplicationPages";

describe("collectApplicationPages", () => {
  it("discards invalidated results and restarts at the first page", async () => {
    const first = { items: ["old"], has_more: true, next_cursor: "expired" };
    const restarted = { items: ["new"], has_more: true, next_cursor: "valid" };
    const last = { items: ["last"], has_more: false, next_cursor: null };
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(first)
      .mockRejectedValueOnce(new ApiError(400, "expired cursor"))
      .mockResolvedValueOnce(restarted)
      .mockResolvedValueOnce(last);

    expect(await collectApplicationPages(fetchPage)).toEqual({
      pages: [restarted, last], pageParams: [null, "valid"],
    });
    expect(fetchPage.mock.calls.map(([cursor]) => cursor)).toEqual([null, "expired", null, "valid"]);
  });

  it("surfaces transient service errors for a retry", async () => {
    const fetchPage = vi.fn().mockRejectedValue(new ApiError(503, "Search unavailable"));
    await expect(collectApplicationPages(fetchPage)).rejects.toMatchObject({ status: 503 });
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
