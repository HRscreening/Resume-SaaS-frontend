import type { OutreachStatus, OutreachStep, StartSequenceResult } from "./types";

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

// Mirrors backend app/modules/talent_search/outreach_copy.py.
export const MERGE_VARS = [
  "candidate_first_name",
  "job_title",
  "company_name",
  "sender_name",
  "apply_url",
  "ai_paragraph",
] as const;

export const DEFAULT_STEPS: OutreachStep[] = [
  {
    subject: "{{job_title}} at {{company_name}}",
    body:
      "Hi {{candidate_first_name}},\n\n" +
      "I'm {{sender_name}} from {{company_name}}. We are hiring a {{job_title}} " +
      "and your background stood out.\n\n" +
      "{{ai_paragraph}}\n\n" +
      "If it interests you, you can see the role and apply here: {{apply_url}}\n\n" +
      "Happy to answer any questions if you reply to this email.",
  },
  {
    subject: "Following up: {{job_title}} at {{company_name}}",
    body:
      "Hi {{candidate_first_name}},\n\n" +
      "Following up on my note about the {{job_title}} role at {{company_name}}. " +
      "If the timing works for you, the application takes a few minutes: {{apply_url}}",
  },
  {
    subject: "Last note: {{job_title}} at {{company_name}}",
    body:
      "Hi {{candidate_first_name}},\n\n" +
      "This is my last note about the {{job_title}} role. If you are open to it, " +
      "you can apply here: {{apply_url}}\n\n" +
      "Either way, all the best.",
  },
];

const STEP_COUNT = 3;
const SUBJECT_MAX = 150;
const BODY_MAX = 4000;

function varsIn(text: string): string[] {
  return Array.from(text.matchAll(/\{\{\s*(\w+)\s*\}\}/g), (m) => m[1]);
}

// First error message, or null. Same rules as backend validate_steps.
export function validateSteps(steps: OutreachStep[]): string | null {
  if (steps.length !== STEP_COUNT) return `A sequence needs exactly ${STEP_COUNT} steps`;
  for (const [index, step] of steps.entries()) {
    const n = index + 1;
    if (step.subject.length < 1) return `Step ${n} needs a subject`;
    if (step.subject.length > SUBJECT_MAX) return `Step ${n} subject is too long`;
    if (step.body.length < 1) return `Step ${n} needs a message`;
    if (step.body.length > BODY_MAX) return `Step ${n} message is too long`;
    const bodyVars = varsIn(step.body);
    const unknown = [...new Set([...varsIn(step.subject), ...bodyVars])]
      .filter((v) => !(MERGE_VARS as readonly string[]).includes(v))
      .sort();
    if (unknown.length > 0) return `Unknown field {{${unknown[0]}}} in step ${n}`;
    if (!bodyVars.includes("apply_url")) return `Step ${n} needs the apply link`;
  }
  return null;
}

// Mirrors the backend cap on pool_entry_ids in one start request.
export const MAX_INVITES = 50;

export function inviteLimitError(count: number): string | null {
  return count > MAX_INVITES ? `Select up to ${MAX_INVITES} candidates at a time. You selected ${count}.` : null;
}

export function buildStartPayload(entryIds: string[], connectionId: string, steps: OutreachStep[]) {
  return { pool_entry_ids: entryIds, oauth_connection_id: connectionId, steps };
}

export function inviteToast(result: StartSequenceResult): string {
  const summary = skipSummary(result.skipped);
  return `Invited ${result.started.length}.${summary ? ` ${summary}` : ""}`;
}
