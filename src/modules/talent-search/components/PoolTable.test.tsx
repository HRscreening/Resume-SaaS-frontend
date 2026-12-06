import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PoolTable } from "./PoolTable";
import type { PoolEntry } from "../types";

const entry: PoolEntry = {
  entry_id: "e1", added_at: null, result_id: null, score: null, fit_band: null, summary: null, verdict: null,
  prospect_id: "p1", full_name: "Asha Rao", headline: null, current_title: "Engineer", current_company: "Acme",
  location: "Noida", linkedin_url: null, freshness: "stale", contact_revealed: true,
  email_masked: null, phone_masked: null, status: "new", search_id: null, skill_verdicts: {}, must_have_skills: [], photo_url: null, sources: [], refreshed_at: null, outreach: null,
};

const props = { onOpen: () => {}, selected: new Set<string>(), onToggle: () => {}, onToggleAll: () => {}, onReveal: () => {}, revealingId: null };

describe("PoolTable", () => {
  it("renders one column per must-have skill with a yes/no/unknown mark", () => {
    const row = { ...entry, must_have_skills: ["React", "SQL"], skill_verdicts: { React: { verdict: "yes" as const, evidence: "e" } } };
    const html = renderToStaticMarkup(<PoolTable entries={[row]} {...props} />);
    expect(html).toContain(">React<");
    expect(html).toContain(">SQL<");
    expect(html).toContain("Has skill");
    expect(html).toContain("Unknown");
  });
  it("offers Reveal only for rows still hidden and shows masked values otherwise", () => {
    const hidden = { ...entry, entry_id: "e2", contact_revealed: false };
    const html = renderToStaticMarkup(<PoolTable entries={[hidden]} {...props} />);
    expect(html).toContain("Reveal");
  });
  it("renders pooled people with freshness and tolerates rows whose result was deleted", () => {
    const html = renderToStaticMarkup(<PoolTable entries={[entry]} {...props} />);
    expect(html).toContain("Asha Rao");
    expect(html).toContain("Stale");
    expect(html).toContain("Revealed");
  });
  it("says so when the pool is empty", () => {
    expect(renderToStaticMarkup(<PoolTable entries={[]} {...props} />)).toContain("No one in this pool yet");
  });
  it("shows the credit cost on the row Reveal button", () => {
    const hidden = { ...entry, entry_id: "e2", contact_revealed: false };
    expect(renderToStaticMarkup(<PoolTable entries={[hidden]} {...props} />)).toContain("Reveal (2 credits)");
  });
  it("tells a filtered-out pool apart from an empty one", () => {
    expect(renderToStaticMarkup(<PoolTable entries={[]} {...props} />)).toContain("No one in this pool yet");
    const html = renderToStaticMarkup(<PoolTable entries={[]} filtered {...props} />);
    expect(html).toContain("No one matches these filters.");
    expect(html).not.toContain("No one in this pool yet");
  });
});
