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

  it("names a source that is down while others work", () => {
    const out = html([{ label: "Searching Apollo", state: "active", unavailableSources: ["Coresignal"] }]);
    expect(out).toContain("Coresignal unavailable, results from other sources");
  });

  it("names every source when all are down", () => {
    const out = html([{ label: "Searching", state: "unavailable", unavailableSources: ["Apollo", "Coresignal"] }]);
    expect(out).toContain("Apollo and Coresignal unavailable");
    expect(out).not.toContain("results from other sources");
  });

  it("shows nothing extra when every source works", () => {
    expect(html([{ label: "Searching Apollo", state: "done", unavailableSources: [] }])).not.toContain("unavailable");
  });
});
