import { request } from "@/lib/api";
import type { OAuthConnection } from "@/modules/oauth/types";

export function listOAuthConnections(): Promise<OAuthConnection[]> {
  return request<OAuthConnection[]>("/api/oauth/connections");
}

export function startGoogleAuthorization(): Promise<{ authorization_url: string }> {
  return request("/api/oauth/google/authorize", {
    method: "POST",
    body: JSON.stringify({ capabilities: ["email.send"] }),
  });
}

export function disconnectOAuthConnection(connectionId: string): Promise<void> {
  return request<void>(`/api/oauth/connections/${encodeURIComponent(connectionId)}`, {
    method: "DELETE",
  });
}

