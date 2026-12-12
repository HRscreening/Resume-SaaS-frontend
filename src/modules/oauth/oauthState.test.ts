import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { oauthErrorMessage, readOAuthCallback, removeOAuthCallbackParams } from "@/modules/oauth/oauthState";

describe("OAuth callback state", () => {
  it("parses a successful callback", () => {
    expect(readOAuthCallback("?oauth=connected&provider=google&connection_id=abc")).toEqual({
      kind: "connected",
      provider: "google",
    });
  });

  it("maps failure codes without exposing raw provider details", () => {
    expect(readOAuthCallback("?oauth=failed&provider=google&error=OAUTH_SCOPE_MISSING")).toEqual({
      kind: "failed",
      provider: "google",
      message: "Email permission was not granted. Reconnect and allow email sending.",
    });
  });

  it("removes only transient callback parameters", () => {
    const url = new URL("https://app.example/settings?tab=integrations&oauth=connected&provider=google&connection_id=abc#section");
    expect(removeOAuthCallbackParams(url)).toBe("/settings?tab=integrations#section");
  });

  it("maps API error codes", () => {
    expect(oauthErrorMessage(new ApiError(409, "raw detail", "OAUTH_EMAIL_UNAVAILABLE")))
      .toBe("The selected account cannot currently send email.");
  });
});

