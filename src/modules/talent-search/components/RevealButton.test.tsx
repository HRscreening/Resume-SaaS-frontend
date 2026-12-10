import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { revealMessage } from "../logic";
import { RevealView } from "./RevealButton";
import { EmailEditor, looksLikeEmail } from "./EmailEditor";

describe("reveal result mapping", () => {
  it("shows the exact copy for no data and for an unconfigured vendor", () => {
    expect(revealMessage(new ApiError(404, "No contact data available"))).toBe("No contact data available");
    expect(revealMessage(new ApiError(503, "Contact reveal is not set up yet"))).toBe("Contact reveal is not set up yet");
  });
  it("passes through other server messages and falls back for unknown errors", () => {
    expect(revealMessage(new ApiError(402, "You are out of credits. Add credits to reveal contact details."))).toContain("out of credits");
    expect(revealMessage("boom")).toBe("Could not reveal contact details. Please try again.");
  });
});

describe("RevealView", () => {
  it("offers a Reveal button before any reveal and shows no contact", () => {
    const html = renderToStaticMarkup(<RevealView contact={null} error={null} pending={false} onReveal={() => {}} />);
    expect(html).toContain("Reveal contact");
    expect(html).not.toContain("@");
  });
  it("shows the contact after a successful reveal", () => {
    const html = renderToStaticMarkup(
      <RevealView contact={{ email: "asha@acme.com", phone: "+91 98100 00000" }} error={null} pending={false} onReveal={() => {}} />,
    );
    expect(html).toContain("asha@acme.com");
    expect(html).toContain("+91 98100 00000");
  });
  it("shows the no-data message on error", () => {
    const html = renderToStaticMarkup(<RevealView contact={null} error="No contact data available" pending={false} onReveal={() => {}} />);
    expect(html).toContain("No contact data available");
  });
});

describe("RevealView for an already revealed contact", () => {
  it("offers Show contact without the credits hint", () => {
    const html = renderToStaticMarkup(<RevealView contact={null} error={null} pending={false} revealed onReveal={() => {}} />);
    expect(html).toContain("Show contact");
    expect(html).not.toContain("Uses credits");
  });
});

describe("EmailEditor", () => {
  it("offers Add email when none is known and Change email when one is", () => {
    expect(renderToStaticMarkup(<EmailEditor hasEmail={false} saving={false} error={null} onSave={() => {}} />)).toContain("Add email");
    expect(renderToStaticMarkup(<EmailEditor hasEmail saving={false} error={null} onSave={() => {}} />)).toContain("Change email");
  });
  it("opens to an address field with Save disabled until it looks like an email", () => {
    const html = renderToStaticMarkup(<EmailEditor hasEmail={false} saving={false} error={null} onSave={() => {}} initialOpen />);
    expect(html).toContain('type="email"');
    expect(html).toMatch(/<button type="submit"[^>]*disabled=""[^>]*>Save/);
    expect(looksLikeEmail(" asha@acme.com ")).toBe(true);
    expect(looksLikeEmail("asha@acme")).toBe(false);
  });
});
