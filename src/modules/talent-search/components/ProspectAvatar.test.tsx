import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { avatarState } from "../logic";
import { ProspectAvatar } from "./ProspectAvatar";

describe("ProspectAvatar", () => {
  it("renders the image when there is a photo", () => {
    expect(renderToStaticMarkup(<ProspectAvatar name="Asha Rao" photoUrl="https://x/p.jpg" />)).toContain("<img");
  });
  it("renders initials without a photo", () => {
    expect(renderToStaticMarkup(<ProspectAvatar name="Asha Rao" photoUrl={null} />)).toContain(">AR<");
  });
  it("falls back to initials after an image error, and to an empty tile with no name", () => {
    // onError sets failed=true; the render decision is this pure function (no DOM events without jsdom).
    expect(avatarState("Asha Rao", "https://x/p.jpg", true)).toEqual({ kind: "initials", initials: "AR" });
    expect(renderToStaticMarkup(<ProspectAvatar name={null} photoUrl={null} />)).toMatch(/><\/div>$/);
  });
});
