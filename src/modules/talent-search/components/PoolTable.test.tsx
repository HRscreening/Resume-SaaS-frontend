import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PoolTable } from "./PoolTable";
import type { PoolEntry } from "../types";

const entry: PoolEntry = {
  entry_id: "e1", added_at: null, result_id: null, score: null, fit_band: null, summary: null, verdict: null,
  prospect_id: "p1", full_name: "Asha Rao", headline: null, current_title: "Engineer", current_company: "Acme",
  location: "Noida", linkedin_url: null, freshness: "stale", contact_revealed: true,
  email_masked: null, phone_masked: null, status: "new", search_id: null, skill_verdicts: {}, must_have_skills: [], photo_url: null, sources: [],
};

describe("PoolTable", () => {
  it("renders pooled people with freshness and tolerates rows whose result was deleted", () => {
    const html = renderToStaticMarkup(<PoolTable entries={[entry]} onOpen={() => {}} />);
    expect(html).toContain("Asha Rao");
    expect(html).toContain("Stale");
    expect(html).toContain("Revealed");
  });
  it("says so when the pool is empty", () => {
    expect(renderToStaticMarkup(<PoolTable entries={[]} onOpen={() => {}} />)).toContain("No one in this pool yet");
  });
});
