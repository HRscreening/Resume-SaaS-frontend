import { ApiError } from "@/lib/api";

const ERROR_MESSAGES: Record<string, string> = {
  OAUTH_NOT_CONFIGURED: "Google integration is not available right now.",
  OAUTH_TRANSACTION_INVALID: "This connection request expired. Please try again.",
  OAUTH_PROVIDER_REJECTED: "Google authorization was cancelled or declined.",
  OAUTH_SCOPE_MISSING: "Email permission was not granted. Reconnect and allow email sending.",
  OAUTH_REAUTHORIZATION_REQUIRED: "Your Google connection must be authorized again.",
  OAUTH_CONNECTION_NOT_FOUND: "The selected account is no longer connected.",
  OAUTH_PROVIDER_UNAVAILABLE: "Google is temporarily unavailable. Please try again.",
  OAUTH_EMAIL_UNAVAILABLE: "The selected account cannot currently send email.",
};

export function oauthErrorMessage(error: unknown, fallback = "Could not complete the Google connection."): string {
  const code = error instanceof ApiError ? error.code : undefined;
  return (code && ERROR_MESSAGES[code]) || fallback;
}

export type OAuthCallbackResult =
  | { kind: "connected"; provider: string }
  | { kind: "failed"; provider: string; message: string };

export function readOAuthCallback(search: string): OAuthCallbackResult | null {
  const params = new URLSearchParams(search);
  const result = params.get("oauth");
  const provider = params.get("provider") || "provider";
  if (result === "connected") return { kind: "connected", provider };
  if (result === "failed") {
    const code = params.get("error") || "";
    return {
      kind: "failed",
      provider,
      message: ERROR_MESSAGES[code] || "The account could not be connected. Please try again.",
    };
  }
  return null;
}

export function removeOAuthCallbackParams(url: URL): string {
  ["oauth", "provider", "connection_id", "error"].forEach((key) => url.searchParams.delete(key));
  return `${url.pathname}${url.search}${url.hash}`;
}

