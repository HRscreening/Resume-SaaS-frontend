import { describe, expect, it } from "vitest";
import { canStartRun, chatPayload, chatTooLong, CHAT_TOO_LONG, counterLabel, rejectReady, MIN_VERDICTS } from "../logic";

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

describe("chatTooLong (M1, T3)", () => {
  it("refuses messages over 4000 characters on the JD page only", () => {
    expect(chatTooLong("y".repeat(4001), true)).toBe(true);
    expect(chatTooLong("y".repeat(4000), true)).toBe(false);
    expect(chatTooLong("y".repeat(4001), false)).toBe(false); // the start page reads a long paste as a JD
  });
  it("uses the exact copy with no em-dash", () => {
    expect(CHAT_TOO_LONG).toBe("That is too long for the chat. Use Edit text to paste a full JD.");
  });
  it("never sends a JD-page message as jd_text", () => {
    expect(chatPayload("y".repeat(5000), true)).toEqual({ message: "y".repeat(5000) });
  });
});
