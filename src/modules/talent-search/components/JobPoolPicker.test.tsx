import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JobPoolPicker } from "./JobPoolPicker";

describe("JobPoolPicker", () => {
  it("lists the account's jobs so a paid pool is reachable without the search URL", () => {
    const html = renderToStaticMarkup(
      <JobPoolPicker jobs={[{ id: "j1", title: "Frontend Engineer" }]} jobId="" onJob={() => {}} />,
    );
    expect(html).toContain("View a job&#x27;s pool");
    expect(html).toContain('value="j1"');
    expect(html).toContain("Frontend Engineer");
  });
});
