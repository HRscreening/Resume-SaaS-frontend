import type { OutreachStatus } from "./types";

const FINISHED_LABEL: Record<Exclude<OutreachStatus["status"], "active">, string> = {
  applied: "Applied",
  completed: "Sequence finished",
  unsubscribed: "Unsubscribed",
  stopped: "Stopped",
  send_failed: "Could not send: reconnect Gmail",
};

export function outreachLabel(o: OutreachStatus | null): string {
  if (!o) return "";
  if (o.status !== "active") return FINISHED_LABEL[o.status];
  return o.sent_steps === 0 ? "Starting" : `Email ${o.sent_steps} of ${o.total_steps} sent`;
}

export function canStop(o: OutreachStatus | null): boolean {
  return o?.status === "active";
}

const SKIP_LABEL: Record<string, string> = {
  no_email: "without an email",
  suppressed: "unsubscribed before",
  already_invited: "already invited",
  not_found: "no longer in the pool",
};

export function skipSummary(skipped: { reason: string }[]): string {
  if (skipped.length === 0) return "";
  const parts = Object.keys(SKIP_LABEL)
    .map((reason) => ({ reason, count: skipped.filter((s) => s.reason === reason).length }))
    .filter((p) => p.count > 0)
    .map((p) => `${p.count} ${SKIP_LABEL[p.reason]}`);
  return `${skipped.length} skipped: ${parts.join(", ")}`;
}
