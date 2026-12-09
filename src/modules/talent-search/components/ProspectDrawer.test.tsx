import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FreshnessLine } from "./ProspectDrawer";
import { ProspectAvatar } from "./ProspectAvatar";
import { RevealView } from "./RevealButton";

describe("drawer freshness line", () => {
  it("shows the last checked date, never the vendor", () => {
    const html = renderToStaticMarkup(<FreshnessLine freshness="fresh" refreshedAt="2026-11-12T10:00:00Z" needsReview={false} />);
    expect(html).toContain("Last checked 12 Nov 2026");
    expect(html).not.toContain("Crustdata");
    expect(html).not.toContain("Refreshed");
  });
  it("says so when never checked", () => {
    const html = renderToStaticMarkup(<FreshnessLine freshness="unverified" refreshedAt={null} needsReview={false} />);
    expect(html).toContain("Not checked yet");
  });
});

describe("drawer without a photo", () => {
  it("renders initials when photo_url is null (hide photos on)", () => {
    const html = renderToStaticMarkup(<ProspectAvatar name="Asha Rao" photoUrl={null} size="lg" />);
    expect(html).toContain(">AR<");
    expect(html).not.toContain("<img");
  });
});

describe("drawer contact section", () => {
  it("shows masked email and phone with the reveal button still available", () => {
    const html = renderToStaticMarkup(
      <RevealView contact={null} error={null} pending={false} maskedEmail="a***@acme.com" maskedPhone="******1234" onReveal={() => {}} />,
    );
    expect(html).toContain("a***@acme.com");
    expect(html).toContain("******1234");
    expect(html).toContain("Reveal contact");
  });
  it("disables the button with the no-data text after an empty reveal", () => {
    const html = renderToStaticMarkup(<RevealView contact={null} error={null} pending={false} noData onReveal={() => {}} />);
    expect(html).toContain("No contact data available");
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).not.toContain("Uses credits");
    expect(html).not.toContain('role="alert"');
  });
});
