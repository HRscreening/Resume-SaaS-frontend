export type OAuthConnectionStatus =
  | "active"
  | "reauthorization_required"
  | "revoked"
  | "error";

export interface OAuthConnection {
  id: string;
  provider: "google" | "microsoft";
  provider_account_id: string;
  account_email: string | null;
  account_display_name: string | null;
  granted_scopes: string[];
  status: OAuthConnectionStatus;
  token_expires_at: string;
  created_at: string;
  updated_at: string;
}

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export function canSendEmail(connection: OAuthConnection): boolean {
  return connection.status === "active"
    && connection.provider === "google"
    && connection.granted_scopes.includes(GMAIL_SEND_SCOPE);
}

