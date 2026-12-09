import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ProcessingStep } from "../flow";
import { ProcessingSteps } from "./ProcessingSteps";

const html = (steps: ProcessingStep[]) => renderToStaticMarkup(<ProcessingSteps steps={steps} />);

describe("ProcessingSteps", () => {
  it("renders each step label with its state", () => {
    const out = html([
      { label: "Reading your JD", state: "done" },
      { label: "Searching Apollo", state: "active" },
      { label: "Ranking candidates", state: "waiting" },
    ]);
    for (const label of ["Reading your JD", "Searching Apollo", "Ranking candidates"]) expect(out).toContain(label);
    expect(out).toContain('data-state="done"');
    expect(out).toContain('data-state="active"');
    expect(out).toContain('data-state="waiting"');
  });

  it("says search is unavailable without mentioning any source", () => {
    const out = html([{ label: "Searching talent databases", state: "unavailable" }]);
    expect(out).toContain("Search is unavailable right now. Please try again shortly.");
    expect(out).not.toMatch(/source/i);
  });

  it("shows nothing extra while search works", () => {
    expect(html([{ label: "Searching talent databases", state: "active" }])).not.toContain("unavailable");
  });
});
