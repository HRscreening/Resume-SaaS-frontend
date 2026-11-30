import { describe, expect, it, vi } from "vitest";
import { cacheChatSearch, talentSearchKeys } from "./api";
import type { TalentSearch } from "./types";

describe("cacheChatSearch", () => {
  it("seeds the search and invalidates the recent-searches list", () => {
    const qc = { setQueryData: vi.fn(), invalidateQueries: vi.fn() };
    cacheChatSearch(qc, { id: "s1" } as TalentSearch);
    expect(qc.setQueryData).toHaveBeenCalledWith(talentSearchKeys.search("s1"), { id: "s1" });
    expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: talentSearchKeys.list });
  });
});
