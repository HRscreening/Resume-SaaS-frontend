import { describe, expect, it } from "vitest";
import { canStartRun, chatPayload, counterLabel, rejectReady, MIN_VERDICTS } from "../logic";

describe("calibration gate", () => {
  it("enables the full run only after 3 verdicts, or when calibration was skipped", () => {
    expect(MIN_VERDICTS).toBe(3);
    expect(canStartRun(2, false)).toBe(false);
    expect(canStartRun(3, false)).toBe(true);
    expect(canStartRun(0, true)).toBe(true);
  });

  it("requires a reason to reject", () => {
    expect(rejectReady("")).toBe(false);
    expect(rejectReady(undefined)).toBe(false);
    expect(rejectReady("Wrong stack")).toBe(true);
  });

  it("words the counter, capped at the minimum", () => {
    expect(counterLabel(2)).toBe("2 of 3 verdicts");
    expect(counterLabel(7)).toBe("3 of 3 verdicts");
  });
});

describe("chatPayload", () => {
  it("sends a long first message as the job description", () => {
    const jd = "x".repeat(600);
    expect(chatPayload(jd, false)).toEqual({ message: "", jd_text: jd });
  });
  it("sends short text, and any text within a conversation, as a message", () => {
    expect(chatPayload(" Senior React in Noida ", false)).toEqual({ message: "Senior React in Noida" });
    expect(chatPayload("y".repeat(600), true)).toEqual({ message: "y".repeat(600) });
  });
});
