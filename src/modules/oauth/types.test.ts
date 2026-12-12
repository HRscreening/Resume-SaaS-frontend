import { describe, expect, it } from "vitest";
import { canSendEmail, GMAIL_SEND_SCOPE, type OAuthConnection } from "@/modules/oauth/types";

function connection(overrides: Partial<OAuthConnection> = {}): OAuthConnection {
  return {
    id: "connection-1",
    provider: "google",
    provider_account_id: "provider-1",
    account_email: "user@example.com",
    account_display_name: "User",
    granted_scopes: [GMAIL_SEND_SCOPE],
    status: "active",
    token_expires_at: "2026-12-01T00:00:00Z",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("canSendEmail", () => {
  it("allows only active Google connections with the Gmail send scope", () => {
    expect(canSendEmail(connection())).toBe(true);
    expect(canSendEmail(connection({ status: "reauthorization_required" }))).toBe(false);
    expect(canSendEmail(connection({ granted_scopes: [] }))).toBe(false);
    expect(canSendEmail(connection({ provider: "microsoft" }))).toBe(false);
  });
});

