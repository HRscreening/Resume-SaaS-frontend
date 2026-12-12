import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultFilters } from "./ResultFilters";
import { EMPTY_FILTERS } from "../metrics";

describe("ResultFilters", () => {
  const html = renderToStaticMarkup(
    <ResultFilters filters={{ ...EMPTY_FILTERS, skills: ["React"] }} mustHaves={["React", "Node"]} onChange={() => {}} />,
  );

  it("renders one chip per must-have and marks the active one", () => {
    expect(html.match(/data-skill-chip/g)?.length).toBe(2);
    expect(html).toMatch(/data-skill-chip[^>]*aria-pressed="true"[^>]*>React</);
    expect(html).toMatch(/data-skill-chip[^>]*aria-pressed="false"[^>]*>Node</);
  });

  it("offers every freshness and sort option", () => {
    for (const t of ["Fresh", "Recent", "Stale", "Unverified", "Best match", "Shortest current tenure", "Recently refreshed", "Freshest"]) {
      expect(html).toContain(t);
    }
  });
});
