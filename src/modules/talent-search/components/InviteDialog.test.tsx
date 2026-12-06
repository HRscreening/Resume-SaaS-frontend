import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_STEPS } from "../outreach";
import { InviteDialogBody, type InviteDialogBodyProps } from "./InviteDialogBody";

const base: InviteDialogBodyProps = {
  steps: DEFAULT_STEPS, selected: 0, onSelect: () => {}, onChange: () => {}, onInsertVar: () => {},
  bodyRef: { current: null }, senderControl: <span>sender</span>, showConnect: false,
  validationError: null, serverError: null, preview: { html: null, loading: false, error: null },
  onPreview: () => {}, onCancel: () => {}, onStart: () => {}, starting: false, hasSender: true,
};

const startButton = (html: string) => html.match(/<button[^>]*>Start sequence<\/button>/)?.[0] ?? "";

describe("InviteDialogBody", () => {
  it("shows connect Gmail link when no connection", () => {
    const html = renderToStaticMarkup(<InviteDialogBody {...base} showConnect hasSender={false} />);
    expect(html).toContain("Connect Gmail to send from your own address");
    expect(html).toContain('href="/settings?tab=integrations"');
    expect(startButton(html)).toContain("disabled=");
  });

  it("start is disabled while a step is invalid", () => {
    const html = renderToStaticMarkup(<InviteDialogBody {...base} validationError="Step 1 needs the apply link" />);
    expect(html).toContain("Step 1 needs the apply link");
    expect(startButton(html)).toContain("disabled=");
  });

  it("enables start for a valid sequence with a sender", () => {
    expect(startButton(renderToStaticMarkup(<InviteDialogBody {...base} />))).not.toContain("disabled=");
  });
});
