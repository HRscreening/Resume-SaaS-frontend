import { ApiError } from "@/lib/api";
import type { Answer, ClarifyingQuestion, Freshness, PoolEntry, SearchResult, TalentSearch } from "./types";

export type AvatarState = { kind: "img" | "initials" | "blank"; initials: string };

export function initialsOf(name: string | null | undefined): string {
  if (!name) return "";
  const letters = name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean)
    .map((part) => part[0].toUpperCase());
  if (letters.length === 0) return "";
  return letters.length === 1 ? letters[0] : letters[0] + letters[letters.length - 1];
}

export function avatarState(name: string | null | undefined, photoUrl: string | null | undefined, failed: boolean): AvatarState {
  const initials = initialsOf(name);
  if (photoUrl && !failed) return { kind: "img", initials };
  return initials ? { kind: "initials", initials } : { kind: "blank", initials: "" };
}

export type Selection = { optionId?: string; other?: string };

export function buildAnswers(questions: ClarifyingQuestion[], selections: Partial<Record<string, Selection>>): Answer[] {
  const answers: Answer[] = [];
  for (const q of questions) {
    const s = selections[q.field];
    if (!s) continue;
    if (s.optionId) answers.push({ field: q.field, option_id: s.optionId });
    else if (s.other && s.other.trim()) answers.push({ field: q.field, other_text: s.other.trim() });
  }
  return answers;
}

export function formatMonths(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years && rest) return `${years}y ${rest}m`;
  if (years) return `${years}y`;
  return `${rest}m`;
}

// Recruiters never see which data vendor a person came from: every external source
// reads as one generic label. Vendor names show only in test-mode tools (vendorLabel).
const SOURCE_LABELS: Record<string, string> = { internal: "Your resumes", sample: "Sample data" };
export const EXTERNAL_SOURCE_LABEL = "HireSort talent network";
const VENDOR_LABELS: Record<string, string> = { crustdata: "Crustdata", coresignal: "Coresignal", apollo: "Apollo", prospeo: "Prospeo", contactout: "ContactOut" };

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? EXTERNAL_SOURCE_LABEL;
}

export function sourcesLabel(sources: string[]): string {
  return [...new Set(sources.map(sourceLabel))].join(" + ");
}

export function vendorLabel(source: string): string {
  return VENDOR_LABELS[source] ?? sourceLabel(source);
}

export const SOURCES_DOWN_NOTICE = "Some sources were unavailable, so you may see fewer candidates.";

export function providerNotice(status: Record<string, string>): string {
  return Object.values(status).some((state) => state !== "ok") ? SOURCES_DOWN_NOTICE : "";
}

export const FIT_LABEL: Record<string, string> = { strong: "Strong fit", good: "Good fit", partial: "Partial fit", weak: "Weak fit" };

export const SWITCH_LABEL: Record<string, string> = {
  high: "Likely open to a move",
  medium: "Maybe open to a move",
  low: "Recently moved",
  unknown: "Not enough history",
};

// A sample or legacy run is polled for at most 3 minutes (the worker gives up after
// 6, and a search stuck longer can be restarted). A full run can take much longer and
// is polled for as long as it is running, until it goes stale.
export const MAX_POLL_MS = 3 * 60 * 1000;

// Mirrors backend service.STALE_SEARCH_AFTER: an in-flight search not updated for this
// long was lost, and the backend lets it be started again.
export const STALE_SEARCH_AFTER_MS = 20 * 60 * 1000;
export const STALE_NOTICE = "This is taking longer than usual. You can start it again.";

export const CAPPED_STATUSES = ["sampling", "searching"];
const IN_FLIGHT_STATUSES = ["sampling", "searching", "running"];
const SETTLED_STATUSES = ["sampled", "completed", "stopped_no_credits", "done", "failed"];

export function isStale(status: string | undefined, updatedAt: string | null | undefined, now: number): boolean {
  if (!status || !IN_FLIGHT_STATUSES.includes(status) || !updatedAt) return false;
  const updated = Date.parse(updatedAt);
  return Number.isFinite(updated) && now - updated >= STALE_SEARCH_AFTER_MS;
}

// When a fresh in-flight search turns stale, so the page can re-render at that moment.
export function staleAt(status: string | undefined, updatedAt: string | null | undefined): number | null {
  if (!status || !IN_FLIGHT_STATUSES.includes(status) || !updatedAt) return null;
  const updated = Date.parse(updatedAt);
  return Number.isFinite(updated) ? updated + STALE_SEARCH_AFTER_MS : null;
}

export function shouldPoll(status: string | undefined, now: number, pollUntil: number | undefined, updatedAt?: string | null): boolean {
  if (isStale(status, updatedAt, now)) return false;
  if (status === "running") return true;
  return !!status && CAPPED_STATUSES.includes(status) && (pollUntil === undefined || now < pollUntil);
}

export function finishedRun(previous: string | undefined, next: string | undefined): boolean {
  return !!previous && !!next && IN_FLIGHT_STATUSES.includes(previous) && SETTLED_STATUSES.includes(next);
}

// ---- errors ----

export const NOT_ENABLED = "Candidate search is not enabled for this account yet.";
const GENERIC_ERROR = "Something went wrong. Please try again.";

// Only the feature-flag 404 ("Not found") means the account is not enabled; any other
// 404 carries its own detail, such as "Screening not found".
export function errorText(e: unknown): string {
  if (e instanceof ApiError && e.status === 404 && e.message === "Not found") return NOT_ENABLED;
  return e instanceof Error && e.message ? e.message : GENERIC_ERROR;
}

export function actionErrorText(errors: unknown[]): string | null {
  const first = errors.find((e) => e != null);
  return first == null ? null : errorText(first);
}

// ---- intake chat ----

const JD_MIN_CHARS = 500;
const MESSAGE_MAX_CHARS = 4000;
const JD_MAX_CHARS = 20_000; // the server keeps the first 20,000 characters (route.MAX_JD_CHARS)

export const CHAT_TOO_LONG = "That is too long for the chat. Use Edit text to paste a full JD.";

// On the JD page a long message is refused (the JD there is changed with Edit text), so it never
// reaches the server as a JD that would be discarded.
export function chatTooLong(text: string, hasSearch: boolean): boolean {
  return hasSearch && text.trim().length > MESSAGE_MAX_CHARS;
}

// A long first message on the start page is a pasted job description; the server reads it as one
// and keeps it as the source for later turns.
export function chatPayload(text: string, hasSearch: boolean): { message: string; jd_text?: string } {
  const trimmed = text.trim();
  const asJd = !hasSearch && trimmed.length > JD_MIN_CHARS;
  return asJd ? { message: "", jd_text: trimmed.slice(0, JD_MAX_CHARS) } : { message: trimmed };
}

// ---- calibration ----

export const MIN_VERDICTS = 3;
export const REJECT_REASONS = ["Wrong seniority", "Wrong stack", "Wrong location", "Not hands-on", "Other"] as const;

export function canStartRun(verdictsGiven: number, skipped: boolean): boolean {
  return skipped || verdictsGiven >= MIN_VERDICTS;
}

export function rejectReady(reason: string | null | undefined): boolean {
  return !!reason && reason.trim().length > 0;
}

export function counterLabel(verdictsGiven: number): string {
  return `${Math.min(verdictsGiven, MIN_VERDICTS)} of ${MIN_VERDICTS} verdicts`;
}

// ---- run bar ----

export const MIN_TARGET = 1;
export const MAX_TARGET = 100;
export const DEFAULT_TARGET = 20;

export function clampTarget(n: number): number {
  if (!Number.isFinite(n)) return MIN_TARGET;
  return Math.min(MAX_TARGET, Math.max(MIN_TARGET, Math.trunc(n)));
}

// The field keeps what was typed; it is only clamped on blur or Start, and an empty or
// non-numeric entry is invalid rather than silently becoming 1.
export function parseTarget(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? clampTarget(n) : null;
}

export function runProgressLabel(found: number, target: number): string {
  return `${found} of ${target} added`;
}

export function degradedNotices(status: Record<string, string>): string[] {
  const notice = providerNotice(status);
  return notice ? [notice] : [];
}

type RunSummary = Pick<TalentSearch, "status" | "found_count" | "target_count" | "provider_status">;

export function runBarNotices(search: RunSummary): { credits: string | null; degraded: string[]; progress: string | null } {
  const ranOrRunning = ["running", "completed", "stopped_no_credits"].includes(search.status);
  return {
    credits: search.status === "stopped_no_credits" ? `Out of credits: added ${search.found_count} of ${search.target_count}.` : null,
    degraded: degradedNotices(search.provider_status),
    progress: ranOrRunning && search.status !== "stopped_no_credits" ? runProgressLabel(search.found_count, search.target_count) : null,
  };
}

// "done" is the legacy finished state; the backend starts a run from any settled status.
const STARTABLE_STATUSES = ["sampled", "completed", "stopped_no_credits", "done", "failed"];
const RAN_STATUSES = ["completed", "stopped_no_credits", "done", "failed"];
const FULL_RUN_STATUSES = ["running", "completed", "stopped_no_credits", "done"];

// A search with a job got as far as a full run, so a failure there keeps the results and
// Run again; a failed sample has neither and is retried from the JD page.
export function showsFullRun(status: string, screeningId: string | null | undefined): boolean {
  return FULL_RUN_STATUSES.includes(status) || (status === "failed" && !!screeningId);
}

// A search fills one job: its own, or the one the server creates from its JD, so there is nothing to pick.
export function canPressStart(status: string, pending: boolean, stale = false): boolean {
  return !pending && (stale || STARTABLE_STATUSES.includes(status));
}

export function runButtonLabel(status: string, stale = false): string {
  return RAN_STATUSES.includes(status) || (status === "running" && stale) ? "Run again" : "Start run";
}

export const SPEC_CHANGED_NOTICE =
  "Your earlier verdicts no longer count after this change. Press Preview again to review fresh profiles, or skip calibration.";

// The server counts only verdicts given under the current calibration key, so more
// verdicts on the sample than it counts means an edit made some of them stop counting.
export function verdictsDiscarded(rows: Array<Pick<SearchResult, "verdict">>, verdictsGiven: number, skipped: boolean): boolean {
  if (skipped) return false;
  return rows.filter((r) => r.verdict !== "pending").length > verdictsGiven;
}

// ---- freshness and reveal ----

const FRESHNESS_LABELS: Record<Freshness, string> = { fresh: "Fresh", recent: "Recent", stale: "Stale", unverified: "Unverified" };

export function freshnessLabel(f: Freshness): string {
  return FRESHNESS_LABELS[f] ?? "Unverified";
}

export function refreshedLabel(iso: string | null | undefined): string {
  if (!iso) return "Not yet verified";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not yet verified";
  return `Refreshed ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const NO_CONTACT_DATA = "No contact data available";

// "Last checked 12 Nov 2026"; the date uses UTC parts so it never depends on the runner.
export function lastCheckedLabel(refreshedAt: string | null | undefined): string {
  const date = refreshedAt ? new Date(refreshedAt) : null;
  if (!date || Number.isNaN(date.getTime())) return "Not checked yet";
  return `Last checked ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

// The reveal endpoint answers 404 with this detail when no vendor had data (nothing is charged).
export function isNoContactData(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404 && error.message === NO_CONTACT_DATA;
}

// Every reveal failure carries its own copy (404 no data, 402 credits, 409/503 retry),
// and a client-side refusal such as ReadOnlyError is an Error too.
export function revealMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Could not reveal contact details. Please try again.";
}

// A pool row carries the headline fields only; the drawer fills the rest with empty values.
export function poolEntryToResult(e: PoolEntry): SearchResult {
  return {
    id: e.result_id ?? e.entry_id, prospect_id: e.prospect_id, rank: 0, score: e.score ?? 0, fit_band: e.fit_band ?? "weak",
    summary: e.summary, skill_verdicts: e.skill_verdicts, verdict: e.verdict ?? "pending", reject_reason: null, full_name: e.full_name,
    headline: e.headline, current_title: e.current_title, current_company: e.current_company, location: e.location,
    photo_url: e.photo_url, linkedin_url: e.linkedin_url, sources: e.sources, work_history: [], skills: [], total_years: null,
    tenure: { total_months: 0, avg_months: 0, current_months: 0, role_count: 0 }, switch_likelihood: "unknown",
    is_sample: false, needs_review: false, freshness: e.freshness, refreshed_at: e.refreshed_at, contact_revealed: e.contact_revealed,
    email_masked: e.email_masked, phone_masked: e.phone_masked, score_breakdown: e.score_breakdown ?? null,
  };
}
