import { describe, expect, it } from "vitest";
import { canStop, outreachLabel, skipSummary } from "./outreach";
import type { OutreachStatus } from "./types";

const make = (patch: Partial<OutreachStatus>): OutreachStatus => ({
  enrollment_id: "e1", status: "active", sent_steps: 1, total_steps: 3, stop_reason: null, ...patch,
});

describe("outreachLabel", () => {
  it("is empty without an enrollment", () => {
    expect(outreachLabel(null)).toBe("");
  });
  it("shows progress while active, and Starting before the first send", () => {
    expect(outreachLabel(make({ sent_steps: 2 }))).toBe("Email 2 of 3 sent");
    expect(outreachLabel(make({ sent_steps: 0 }))).toBe("Starting");
  });
  it("names each finished state", () => {
    expect(outreachLabel(make({ status: "applied" }))).toBe("Applied");
    expect(outreachLabel(make({ status: "completed" }))).toBe("Sequence finished");
    expect(outreachLabel(make({ status: "unsubscribed" }))).toBe("Unsubscribed");
    expect(outreachLabel(make({ status: "stopped" }))).toBe("Stopped");
    expect(outreachLabel(make({ status: "send_failed" }))).toBe("Could not send: reconnect Gmail");
  });
});

describe("canStop", () => {
  it("is true only for an active sequence", () => {
    expect(canStop(make({}))).toBe(true);
    expect(canStop(null)).toBe(false);
    for (const status of ["completed", "applied", "unsubscribed", "stopped", "send_failed"] as const) {
      expect(canStop(make({ status }))).toBe(false);
    }
  });
});

describe("skipSummary", () => {
  it("is empty when nothing was skipped", () => {
    expect(skipSummary([])).toBe("");
  });
  it("summarises one reason", () => {
    expect(skipSummary([{ reason: "no_email" }])).toBe("1 skipped: 1 without an email");
  });
  it("groups mixed reasons in a stable order", () => {
    expect(skipSummary([{ reason: "already_invited" }, { reason: "no_email" }]))
      .toBe("2 skipped: 1 without an email, 1 already invited");
  });
});
