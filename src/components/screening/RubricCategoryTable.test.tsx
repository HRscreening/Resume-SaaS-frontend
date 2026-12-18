import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RubricCategory } from "@/types";
import { RubricCategoryTable } from "./RubricCategoryTable";

describe("rubric validation feedback", () => {
  it.each([false, true])("renders null fields safely with save attempted = %s", (showValidationErrors) => {
    const category = {
      name: "Technical skills",
      subcategories: [{ name: null, description: null, weight: 3 }],
    } as unknown as RubricCategory;
    const html = renderToStaticMarkup(
      <RubricCategoryTable category={category} colorIndex={0}
        showValidationErrors={showValidationErrors}
        onSubcategoryChange={() => {}} onRemoveSubcategory={() => {}} onAddSubcategory={() => {}} />,
    );
    expect(html.includes("Screening parameter is required.")).toBe(showValidationErrors);
    expect(html.includes("What to evaluate is required.")).toBe(showValidationErrors);
    expect(html.match(/aria-invalid="true"/g) ?? []).toHaveLength(showValidationErrors ? 2 : 0);
    expect(html).toContain("0/60 words");
  });

  it("renders a compact Must Have checkbox column before Importance", () => {
    const category: RubricCategory = {
      name: "Technical skills",
      subcategories: [{ name: "SQL", description: "Query design.", weight: 3, is_must_have: true }],
    };
    const html = renderToStaticMarkup(
      <RubricCategoryTable category={category} colorIndex={0}
        onSubcategoryChange={() => {}} onRemoveSubcategory={() => {}} onAddSubcategory={() => {}} />,
    );

    expect(html).toContain("_4.25rem_minmax(10rem,auto)");
    expect(html.indexOf("What to evaluate</span>")).toBeLessThan(
      html.indexOf(">Must Have</span>"),
    );
    expect(html.indexOf(">Must Have</span>")).toBeLessThan(
      html.indexOf('role="columnheader">Importance</span>'),
    );
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked=""');
  });
});
