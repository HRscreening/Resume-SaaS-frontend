import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { disconnectOAuthConnection, startGoogleAuthorization } from "@/modules/oauth/api";
import { oauthErrorMessage, readOAuthCallback, removeOAuthCallbackParams } from "@/modules/oauth/oauthState";
import type { OAuthConnection, OAuthConnectionStatus } from "@/modules/oauth/types";
import { OAUTH_CONNECTIONS_QUERY_KEY, useOAuthConnections } from "@/modules/oauth/useOAuthConnections";

const STATUS_LABELS: Record<OAuthConnectionStatus, string> = {
  active: "Connected",
  reauthorization_required: "Authorization required",
  revoked: "Access revoked",
  error: "Connection error",
};

export function IntegrationsPanel() {
  const queryClient = useQueryClient();
  const connections = useOAuthConnections();
  const [callback] = useState(() => readOAuthCallback(window.location.search));

  useEffect(() => {
    if (!callback) return;
    void queryClient.invalidateQueries({ queryKey: [OAUTH_CONNECTIONS_QUERY_KEY] });
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.set("tab", "integrations");
    window.history.replaceState({}, "", removeOAuthCallbackParams(cleanUrl));
  }, [callback, queryClient]);

  const authorize = useMutation({
    mutationFn: startGoogleAuthorization,
    onSuccess: ({ authorization_url }) => {
      try {
        const url = new URL(authorization_url);
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid authorization URL");
        window.location.assign(url.href);
      } catch {
        toast.error("Google returned an invalid authorization link. Please try again.");
      }
    },
    onError: (error) => toast.error(oauthErrorMessage(error)),
  });

  const disconnect = useMutation({
    mutationFn: disconnectOAuthConnection,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [OAUTH_CONNECTIONS_QUERY_KEY] });
      toast.success("Google account disconnected.");
    },
    onError: (error) => toast.error(oauthErrorMessage(error, "Could not disconnect this account.")),
  });

  const googleConnections = (connections.data ?? []).filter((item) => item.provider === "google");

  return (
    <div>
      <h2 className="text-xl font-bold text-[#0F0F0F] mb-1">Integrations</h2>
      <p className="text-xs text-[#737373] mb-6">Connect external accounts for user-initiated actions. This does not change how you sign in to HireSort.</p>

      {callback && (
        <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${callback.kind === "connected" ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-700"}`} role="status">
          {callback.kind === "connected" ? "Google account connected successfully." : callback.message}
        </div>
      )}

      <section className="rounded-2xl border border-[#E8E5DF] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8E5DF] text-lg font-semibold text-[#4285F4]">G</div>
            <div>
              <h3 className="text-sm font-semibold text-[#0F0F0F]">Google</h3>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#737373]">Send reports through your Gmail account. HireSort never exposes or stores Google tokens in the browser.</p>
            </div>
          </div>
          <button type="button" onClick={() => authorize.mutate()} disabled={authorize.isPending} className="h-9 shrink-0 rounded-xl bg-[#0F0F0F] px-4 text-sm font-medium text-white hover:bg-[#262626] disabled:opacity-60">
            {authorize.isPending
              ? "Connecting…"
              : googleConnections.length > 0
                ? "Connect another Google account"
                : "Connect Google"}
          </button>
        </div>

        <div className="mt-5 border-t border-[#E8E5DF] pt-4">
          {connections.isLoading ? (
            <p className="text-sm text-[#737373]">Loading connected accounts…</p>
          ) : connections.isError ? (
            <div className="flex items-center justify-between gap-3"><p className="text-sm text-red-600">Could not load connected accounts.</p><button onClick={() => connections.refetch()} className="text-xs font-medium underline">Try again</button></div>
          ) : googleConnections.length === 0 ? (
            <p className="text-sm text-[#737373]">No Google accounts connected.</p>
          ) : (
            <div className="space-y-3">
              {googleConnections.map((connection) => (
                <ConnectionRow key={connection.id} connection={connection} onReconnect={() => authorize.mutate()} reconnecting={authorize.isPending} onDisconnect={() => disconnect.mutate(connection.id)} disconnecting={disconnect.isPending && disconnect.variables === connection.id} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ConnectionRow({ connection, onReconnect, reconnecting, onDisconnect, disconnecting }: { connection: OAuthConnection; onReconnect: () => void; reconnecting: boolean; onDisconnect: () => void; disconnecting: boolean }) {
  const needsReconnect = connection.status === "revoked";
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-[#F9F8F6] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-[#0F0F0F]">{connection.account_display_name || connection.account_email || "Google account"}</p>
        {connection.account_display_name && connection.account_email && <p className="truncate text-xs text-[#737373]">{connection.account_email}</p>}
        <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]"><span className={connection.status === "active" ? "text-green-700" : "text-amber-700"}>{STATUS_LABELS[connection.status]}</span><span className="text-[#A3A3A3]">•</span><span className="text-[#737373]">Send email</span></div>
      </div>
      <div className="flex shrink-0 gap-2">
        {needsReconnect && <button onClick={onReconnect} disabled={reconnecting} className="h-8 rounded-lg bg-[#0F0F0F] px-3 text-xs font-medium text-white disabled:opacity-60">Reconnect</button>}
        {connection.status !== "revoked" && (
          <button onClick={onDisconnect} disabled={disconnecting} className="h-8 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">{disconnecting ? "Disconnecting…" : "Disconnect"}</button>
        )}
      </div>
    </div>
  );
}

