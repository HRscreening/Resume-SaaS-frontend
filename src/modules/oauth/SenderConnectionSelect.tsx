import { useEffect } from "react";
import { canSendEmail } from "@/modules/oauth/types";
import { useOAuthConnections } from "@/modules/oauth/useOAuthConnections";

interface SenderConnectionSelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  // Set false where the HireSort system sender must not be offered (outreach sequences).
  allowSystem?: boolean;
}

export function SenderConnectionSelect({ value, onChange, disabled, allowSystem = true }: SenderConnectionSelectProps) {
  const connections = useOAuthConnections();
  const eligible = (connections.data ?? []).filter(canSendEmail);

  // Never retain a connection that a fresh response says is no longer usable.
  useEffect(() => {
    if (!connections.isLoading && value !== "system" && !eligible.some((item) => item.id === value)) {
      onChange("system");
    }
  }, [connections.isLoading, eligible, onChange, value]);

  return (
    <div className="mt-3">
      <label className="block text-xs font-medium text-[#404040]" htmlFor="share-report-sender">
        Send from
      </label>
      <select
        id="share-report-sender"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || connections.isLoading}
        className="mt-1 h-10 w-full rounded-xl border border-[#D4D4D4] bg-white px-3 text-sm text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none disabled:opacity-60"
      >
        {allowSystem && <option value="system">HireSort system email</option>}
        {eligible.map((connection) => (
          <option key={connection.id} value={connection.id}>
            {connection.account_display_name
              ? `${connection.account_display_name}${connection.account_email ? ` (${connection.account_email})` : ""}`
              : connection.account_email || "Connected Google account"}
          </option>
        ))}
      </select>
      {connections.isError && (
        <p className="mt-1 text-[11px] text-red-600">
          Connected senders could not be loaded.{allowSystem ? " System email is still available." : ""}
        </p>
      )}
      {allowSystem && !connections.isLoading && !connections.isError && eligible.length === 0 && (
        <p className="mt-1 text-[11px] text-[#737373]">
          Want replies from your Gmail?{" "}
          <a href="/settings?tab=integrations" className="underline underline-offset-2">
            Connect Google in Settings
          </a>
          .
        </p>
      )}
    </div>
  );
}

