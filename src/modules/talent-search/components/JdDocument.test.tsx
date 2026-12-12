import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { JdDocument } from "./JdDocument";
import { jdHeaderLine } from "../flow";
import type { TemplatedJD } from "../types";

const jd: TemplatedJD = {
  job_title: "Backend Engineer",
  company_name: "Acme",
  location: "Noida",
  employment_type: null,
  sections: [
    { order: 2, title: "Requirements", description: null, bullets: ["Python", "Postgres"] },
    { order: 1, title: "About the role", description: "Build APIs.", bullets: [] },
    { order: 3, title: "Empty", description: "", bullets: [] },
  ],
};

const base = {
  structured: jd, canUndo: false, busy: false, error: null, editing: false, draft: "", saving: false,
  onDraft: vi.fn(), onStartEdit: vi.fn(), onSave: vi.fn(), onCancel: vi.fn(), onDownload: vi.fn(), onUndo: vi.fn(),
};

describe("JdDocument", () => {
  it("renders sections in order with bullets and drops empty ones", () => {
    const html = renderToStaticMarkup(<JdDocument {...base} />);
    expect(html.indexOf("About the role")).toBeGreaterThan(-1);
    expect(html.indexOf("About the role")).toBeLessThan(html.indexOf("Requirements"));
    expect(html).toContain("<li");
    expect(html).toContain("Postgres");
    expect(html).not.toContain("Empty");
  });

  it("joins only the present header parts", () => {
    expect(jdHeaderLine(jd)).toBe("Acme · Noida");
    expect(jdHeaderLine({ ...jd, company_name: null, location: null })).toBe("");
    expect(renderToStaticMarkup(<JdDocument {...base} />)).toContain("Acme · Noida");
  });

  it("shows the empty state with no JD", () => {
    const html = renderToStaticMarkup(<JdDocument {...base} structured={null} />);
    expect(html).toContain("Your JD will appear here once the role is clear.");
    expect(html).not.toContain("Download PDF");
  });

  it("renders Undo only when can_undo", () => {
    expect(renderToStaticMarkup(<JdDocument {...base} />)).not.toContain("Undo last change");
    expect(renderToStaticMarkup(<JdDocument {...base} canUndo />)).toContain("Undo last change");
  });
});
