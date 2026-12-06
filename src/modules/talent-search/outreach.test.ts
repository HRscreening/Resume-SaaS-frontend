import { describe, expect, it } from "vitest";
import { DEFAULT_STEPS, MAX_INVITES, buildStartPayload, canStop, inviteLimitError, inviteToast, outreachLabel, skipSummary, validateSteps } from "./outreach";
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

describe("validateSteps", () => {
  it("accepts the default sequence, which has no em dashes", () => {
    expect(validateSteps(DEFAULT_STEPS)).toBeNull();
    expect(JSON.stringify(DEFAULT_STEPS)).not.toContain("\u2014");
  });
  it("requires the apply link in every body", () => {
    const steps = DEFAULT_STEPS.map((s, i) => (i === 0 ? { ...s, body: "Hi there" } : s));
    expect(validateSteps(steps)).toBe("Step 1 needs the apply link");
  });
  it("rejects unknown merge fields", () => {
    const steps = DEFAULT_STEPS.map((s, i) => (i === 1 ? { ...s, subject: "Pay {{salary}}" } : s));
    expect(validateSteps(steps)).toBe("Unknown field {{salary}} in step 2");
  });
});

describe("buildStartPayload", () => {
  it("sends the edited steps and the chosen connection", () => {
    const steps = DEFAULT_STEPS.map((s, i) => (i === 0 ? { ...s, subject: "Edited {{job_title}}" } : s));
    expect(buildStartPayload(["a", "b"], "conn1", steps)).toEqual({
      pool_entry_ids: ["a", "b"], oauth_connection_id: "conn1", steps,
    });
  });
});

describe("inviteToast", () => {
  it("adds the skip summary only when someone was skipped", () => {
    expect(inviteToast({ started: ["a", "b"], skipped: [] })).toBe("Invited 2.");
    expect(inviteToast({ started: ["a"], skipped: [{ pool_entry_id: "x", reason: "no_email" }] }))
      .toBe("Invited 1. 1 skipped: 1 without an email");
  });
});

describe("inviteLimitError", () => {
  it("blocks more candidates than one request may invite", () => {
    expect(inviteLimitError(MAX_INVITES)).toBeNull();
    expect(inviteLimitError(MAX_INVITES + 1)).toBe("Select up to 50 candidates at a time. You selected 51.");
  });
});
