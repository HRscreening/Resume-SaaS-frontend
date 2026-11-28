import { describe, expect, it } from "vitest";
import { freshnessLabel, refreshedLabel } from "../logic";

describe("freshness", () => {
  it("labels each state", () => {
    expect(freshnessLabel("fresh")).toBe("Fresh");
    expect(freshnessLabel("unverified")).toBe("Unverified");
  });
  it("words the refreshed date, and a missing one", () => {
    expect(refreshedLabel("2026-11-20T10:00:00Z")).toBe("Refreshed 20 Nov 2026");
    expect(refreshedLabel(null)).toBe("Not yet verified");
  });
});
