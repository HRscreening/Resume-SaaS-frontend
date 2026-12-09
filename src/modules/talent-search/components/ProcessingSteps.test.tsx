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

  it("notes a source that is down while others work", () => {
    const out = html([{ label: "Searching talent databases", state: "active", someUnavailable: true }]);
    expect(out).toContain("Some sources unavailable, results from the others");
  });

  it("says so when every source is down", () => {
    const out = html([{ label: "Searching talent databases", state: "unavailable", someUnavailable: true }]);
    expect(out).toContain("Our sources are unavailable right now");
    expect(out).not.toContain("results from the others");
  });

  it("shows nothing extra when every source works", () => {
    expect(html([{ label: "Searching talent databases", state: "done", someUnavailable: false }])).not.toContain("unavailable");
  });
});
