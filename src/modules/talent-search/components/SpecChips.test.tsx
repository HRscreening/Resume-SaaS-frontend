import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SpecChips } from "./SpecChips";
import { addItem, removeItem, saveBlocked, setYears } from "../specEdit";
import type { SearchSpec } from "../types";

const spec: SearchSpec = {
  role_title: "Backend Engineer", min_years: 3, max_years: 8, locations: [], work_mode: "any",
  must_have_skills: ["Python", "Postgres"], nice_to_have_skills: [], skill_synonyms: {}, title_variants: ["Backend Developer"],
  target_companies: ["Razorpay"], signals: ["open source"], anti_signals: ["agency only"],
};

describe("spec editing", () => {
  it("removing a must-have chip leaves the other skills and does not touch the original", () => {
    const next = removeItem(spec, "must_have_skills", "Postgres");
    expect(next.must_have_skills).toEqual(["Python"]);
    expect(spec.must_have_skills).toEqual(["Python", "Postgres"]);
  });

  it("saving after a removal hands the mutation a spec without that skill", () => {
    const onSave = vi.fn();
    const draft = removeItem(spec, "must_have_skills", "Python");
    if (!saveBlocked(draft)) onSave(draft);
    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0].must_have_skills).toEqual(["Postgres"]);
  });

  it("adds trimmed, unique chips to the new lists", () => {
    const once = addItem(spec, "anti_signals", "  job hopper ");
    expect(once.anti_signals).toEqual(["agency only", "job hopper"]);
    expect(addItem(once, "anti_signals", "job hopper")).toBe(once);
    expect(addItem(once, "signals", "   ")).toBe(once);
  });

  it("blocks Save when min years is above max years", () => {
    expect(saveBlocked(setYears(spec, "min_years", "12"))).toBe(true);
    expect(saveBlocked(setYears(spec, "max_years", ""))).toBe(false);
  });

  it("renders Save disabled for an invalid range", () => {
    const html = renderToStaticMarkup(
      <SpecChips spec={{ ...spec, min_years: 9, max_years: 2 }} saving={false} searching={false} onSave={() => {}} onSearch={() => {}} />,
    );
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Save changes/);
    expect(html).toContain("Not a match");
    expect(html).toContain("Target companies");
  });
});
