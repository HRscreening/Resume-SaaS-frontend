import { getAccessToken } from "@/lib/auth";
import { assertWritable, setAccountRole } from "@/lib/accountSession";
import { clearSessionHint } from "@/lib/sessionHint";
import { createClient } from "@/lib/supabase/client";
import { detectBillingCurrency, type BillingCurrency } from "@/lib/currency";
import { queryClient } from "@/lib/queryClient";
import { invalidateVoiceQueries } from "@/lib/voiceQueryKeys";
import type {
  Profile,
  UsageResponse,
  Counter,
  Rubric,
  // Screening,
  // ScreeningListItem,
  PaginatedResults,
  BatchProgress,
  Resume,
  Score,
  StagesMap,
  HiringStage,
  CandidateQueryState,
  CallListItem,
  InterviewDepth,
} from "@/types";
import {Screening} from "@/modules/screening/types/screening.type"

export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export async function getAuthHeader(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return { Authorization: `Bearer ${token}` };
}

// Thrown by request() on a non-OK response. Extends Error so every existing
// `catch (e) { e instanceof Error ? e.message : ... }` call site keeps
// working unchanged; `status` is additive. Callers that need to distinguish
// server-meaningful statuses (409 conflict vs 422 unprocessable vs 403
// forbidden, for example) should check `error instanceof ApiError` and read
// `.status` rather than pattern-matching on `.message`. `code` is the server's
// machine-readable error code (DomainError.error_code), when it sent one.
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(status: number, detail: string, code?: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function toApiError(body: unknown, status: number): ApiError {
  const code = (body as { code?: unknown } | null)?.code;
  return new ApiError(status, parseErrorDetail(body, status), typeof code === "string" ? code : undefined);
}

function parseErrorDetail(body: unknown, status: number): string {
  if (!body || typeof body !== "object") return `HTTP ${status}`;
  const b = body as Record<string, unknown>;
  const detail = b.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d: any) => (typeof d === "string" ? d : d?.msg ?? JSON.stringify(d)))
      .join("; ");
  }
  if (detail != null) return JSON.stringify(detail);
  if (typeof b.message === "string") return b.message;
  return `HTTP ${status}`;
}

export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  assertWritable(path, options.method);
  const authHeaders = await getAuthHeader();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...(options.headers as Record<string, string> ?? {}),
    },
  });

  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    const body = await res.json().catch(() => ({}));
    throw toApiError(body, res.status);
  }

  // 204 No Content (e.g. DELETE) has no body to parse.
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function requestFormData<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestInit, "body"> = {}
): Promise<T> {
  assertWritable(path, options.method ?? "POST");
  const authHeaders = await getAuthHeader();

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method: options.method ?? "POST",
    body: formData,
    headers: {
      ...authHeaders,
      ...(options.headers as Record<string, string> ?? {}),
    },
  });

  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    const body = await res.json().catch(() => ({}));
    throw toApiError(body, res.status);
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export async function requestStream(path: string, options: RequestInit = {}) {
  assertWritable(path, options.method);
  const headers = new Headers(options.headers);
  const { Authorization } = await getAuthHeader();
  headers.set("Authorization", Authorization);
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    throw toApiError(await res.json().catch(() => ({})), res.status);
  }
  if (!res.body) throw new Error("The server returned an empty stream.");
  return { response: res, body: res.body };
}

// ─── User ─────────────────────────────────────────────────────────────────────

export async function getProfile(): Promise<Profile> {
  const profile = await request<Profile>("/api/user/profile");
  setAccountRole(profile.active_account?.role);
  return profile;
}

export async function updateProfile(
  data: Partial<Pick<Profile, "full_name" | "company_name" | "reported_role" | "guide">>
): Promise<Profile> {
  return request<Profile>("/api/user/profile", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function completeOnboarding(data: {
  full_name: string;
  company_name?: string;
  reported_role?: string;
}): Promise<Profile> {
  return request<Profile>("/api/user/onboarding", {
    method: "POST",
    body: JSON.stringify(data),
  });
}


export async function getUsage(): Promise<UsageResponse> {
  return request<UsageResponse>("/api/user/usage");
}

export async function getScreeningUsage(screeningId: string): Promise<Counter[]> {
  const r = await request<{ counters: Counter[] }>(`/api/v1/screenings/${screeningId}/usage`);
  return r.counters;
}

export async function deleteAccount(): Promise<void> {
  return request<void>("/api/user/account", { method: "DELETE" });
}

// ─── Screenings ───────────────────────────────────────────────────────────────

export async function createJob(data: {
  title: string;
  raw_jd_text: string;
  rubric: Rubric;
}): Promise<{ screening_id: string }> {
  return request<{ screening_id: string }>("/api/screenings/jobs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function createJob_v1(
  data: FormData
): Promise<{ screening_id: string }> {
  return requestFormData("/api/v1/screenings/create-job", data);
}

export async function createJobNew(
  data: FormData,
): Promise<{ screening_id: string; rubric: Rubric }> {
  return requestFormData("/api/v2/screenings/create-job-new", data);
}

function buildUploadHeaders(
  authHeaders: Record<string, string>,
  idempotencyKey: string | undefined,
): Record<string, string> {
  const headers: Record<string, string> = { ...authHeaders };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }
  return headers;
}

async function handleUploadResponse<T>(res: Response): Promise<T> {
  if (res.ok) return res.json() as Promise<T>;
  const body = await res.json().catch(() => ({}));
  if (res.status === 409 && (body as { detail?: string })?.detail === "request_in_flight") {
    throw new Error(
      "Your previous upload is still being processed. Please wait a moment before retrying.",
    );
  }
  throw toApiError(body, res.status);
}

export async function uploadResumesToJob(
  screeningId: string,
  input: File | File[],
  idempotencyKey?: string,
): Promise<{ screening_id: string; batch_id: string; total_files: number; skipped: number }> {
  const authHeaders = await getAuthHeader();
  const formData = new FormData();
  const fileList = Array.isArray(input) ? input : [input];
  // Mirrors addResumesToJob: a single ZIP rides the zip_file field; PDFs and
  // DOCXs ride the repeated `files` field. Backend accepts both shapes on
  // /upload and /add-resumes (commit 59ca9f7).
  const isZip = fileList.length === 1 && fileList[0].name.toLowerCase().endsWith(".zip");
  if (isZip) {
    formData.append("zip_file", fileList[0]);
  } else {
    for (const f of fileList) {
      formData.append("files", f);
    }
  }

  assertWritable("/api/screenings/ID/upload", "POST");
  const res = await fetch(`${API_BASE}/api/screenings/${screeningId}/upload`, {
    method: "POST",
    headers: buildUploadHeaders(authHeaders, idempotencyKey),
    body: formData,
  });
  return handleUploadResponse(res);
}

export async function addResumesToJob(
  screeningId: string,
  input: File | File[],
  idempotencyKey?: string,
): Promise<{ screening_id: string; batch_id: string; new_files: number; total_resumes: number; skipped: number }> {
  const authHeaders = await getAuthHeader();
  const formData = new FormData();
  const fileList = Array.isArray(input) ? input : [input];
  const isZip = fileList.length === 1 && fileList[0].name.toLowerCase().endsWith(".zip");
  if (isZip) {
    formData.append("zip_file", fileList[0]);
  } else {
    for (const f of fileList) {
      formData.append("files", f);
    }
  }
  assertWritable("/api/screenings/ID/add-resumes", "POST");
  const res = await fetch(`${API_BASE}/api/screenings/${screeningId}/add-resumes`, {
    method: "POST",
    headers: buildUploadHeaders(authHeaders, idempotencyKey),
    body: formData,
  });
  return handleUploadResponse(res);
}

export async function parseJDFile(file: File): Promise<{ text: string; char_count: number }> {
  const authHeaders = await getAuthHeader();
  const formData = new FormData();
  formData.append("file", file);
  assertWritable("/api/screenings/parse-jd-file", "POST");
  const res = await fetch(`${API_BASE}/api/screenings/parse-jd-file`, {
    method: "POST",
    headers: authHeaders,
    body: formData,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(parseErrorDetail(body, res.status));
  }
  return res.json();
}

export async function analyzeJD(jdText: string): Promise<Rubric> {
  return request<Rubric>("/api/screenings/generate-rubric", {
    method: "POST",
    body: JSON.stringify({ jd_text: jdText }),
  });
}

// Quota/session metadata the JD stream returns via custom response headers.
// Each field is null when the backend didn't send it (or, cross-origin, didn't
// expose it via Access-Control-Expose-Headers).
export interface JdGenerateMeta {
  // Reprompts remaining in the current window.
  attemptsLeft: number | null;
  // Total reprompts allowed per window (for "x / y" displays).
  maxAttempts: number | null;
  // When the attempt window resets, as a Date; null if unknown.
  resetsAt: Date | null;
}

// Both the JD stream and PDF download share the same jd_session_id window and
// surface their remaining quota through the same custom response headers, so
// parse them once here. Each field is null when the backend didn't send it (or,
// cross-origin, didn't expose it via Access-Control-Expose-Headers).
function parseJdGenerateMeta(res: Response): JdGenerateMeta {
  const attemptsHeader = res.headers.get("X-Attempts-Left");
  const maxHeader = res.headers.get("X-Max-Attempts");
  const resetsHeader = res.headers.get("X-Jd-Generate-Session-Resets-At");
  const resetsDate = resetsHeader ? new Date(resetsHeader) : null;
  return {
    attemptsLeft: attemptsHeader != null ? Number(attemptsHeader) : null,
    maxAttempts: maxHeader != null ? Number(maxHeader) : null,
    // Guard against an unparseable / empty date string.
    resetsAt: resetsDate && !Number.isNaN(resetsDate.getTime()) ? resetsDate : null,
  };
}

// Structured job details the backend uses to ground JD generation. Mirrors the
// backend's JdGenerateInput. The string fields are required (non-empty);
// `yrs_experience`, `salary_compensation_info` and `skills` may be null but the
// keys must still be present. `company_url` must include an http(s):// scheme —
// callers normalize before sending (see JdAiBuilder).
export interface JdGenerateInput {
  job_title: string;
  company_name: string;
  company_url: string;
  employment_type: string;
  work_arrangement:string
  location: string;
  yrs_experience: string | null;
  salary_compensation_info: string | null;
  department: string | null;
  skills: string | null;
}

// Generate (or refine) a job description with AI, streamed token-by-token.
// `jd_details` carries the structured fields the backend grounds on; pass the
// current JD back as `current_Jd` to reprompt an existing draft (send "" for the
// first pass). `onChunk` fires with the full accumulated text so far (not the
// delta) so callers can bind it straight to a textarea.
//
// Returns quota/session metadata from the response headers (see JdGenerateMeta).
// `credentials: "include"` is required so the backend's jd_session_id cookie is
// sent back on reprompts, keeping the attempt window consistent across requests.
//
// Note: `current_Jd` casing is intentional — it matches the backend contract.
export async function generateJDStream(
  body: { jd_details: JdGenerateInput; user_input: string; current_Jd: string },
  onChunk: (fullText: string) => void,
): Promise<JdGenerateMeta> {
  const { response, body: stream } = await requestStream("/api/v1/screenings/generate-jd/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });

  const meta = parseJdGenerateMeta(response);

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onChunk(text);
  }
  // Flush any trailing multi-byte character left in the decoder.
  text += decoder.decode();
  onChunk(text);

  return meta;
}

// Render the current job description as a downloadable PDF. Takes the same
// payload shape as generateJDStream (jd_details + user_input + current_Jd) so
// the backend grounds the document on whatever the user currently has. Returns
// the file blob plus the server-suggested filename (parsed from
// Content-Disposition; null when absent or unexposed cross-origin, so callers
// fall back).
//
// Downloads are rate-limited: a 429 carries a human-readable message in the
// response body (detail/message). parseErrorDetail surfaces that exact text via
// the thrown Error so the UI can show the backend's limit message rather than a
// generic one. `credentials: "include"` mirrors the stream so the download
// shares the same jd_session_id window.
//
// The download shares that window with generateJDStream and returns the same
// quota headers, so `meta` is parsed and returned too — callers update the same
// attempts/resets display they drive off the stream's meta.
export async function downloadJDPdf(
  body: { jd_details: JdGenerateInput; user_input: string; current_Jd: string },
): Promise<{ blob: Blob; filename: string | null; meta: JdGenerateMeta }> {
  const authHeaders = await getAuthHeader();
  assertWritable("/api/v1/screenings/download-generate-jd", "POST");
  const res = await fetch(`${API_BASE}/api/v1/screenings/download-generate-jd`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(body),
    credentials: "include",
  });
  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    const errBody = await res.json().catch(() => ({}));
    throw new Error(parseErrorDetail(errBody, res.status));
  }
  const disposition = res.headers.get("Content-Disposition");
  const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].trim()) : null;
  return { blob: await res.blob(), filename, meta: parseJdGenerateMeta(res) };
}

export async function listScreenings(): Promise<Screening[]> {
  return request<Screening[]>("/api/v2/screenings");
}

export async function getScreening(id: string): Promise<Screening> {
  return request<Screening>(`/api/v2/screenings/${id}`);
}

// New paginated results endpoint. Backend no longer returns per-criterion
// breakdowns in the list payload — instead each candidate carries pre-aggregated
// `category_scores`. Detailed criterion data is fetched on demand via
// getResumeDetail when the analysis sheet opens.
// Accepts either a full CandidateQueryState (preferred) or a plain
// { page, page_size } object for callers that don't filter/sort. Unknown
// params on the backend are tolerated by FastAPI, so it is safe to send
// filter/sort keys ahead of the backend honoring them.
export async function getResumeDetail(
  screeningId: string,
  resumeId: string
): Promise<Resume & { score: Score | null }> {
  return request<Resume & { score: Score | null }>(
    `/api/screenings/${screeningId}/results/${resumeId}`
  );
}

import {Application} from "@/modules/screening/types/application.type"
export type ResumeDetailFull = Resume & {
  profile : Application | null;
  score: Score | null;
  parsed_text: string | null;
  parsed_data: Record<string, unknown> | null;
  page_count: number | null;
  char_count: number | null;
  pdf_url: string | null;
  pdf_filename: string | null;
};

// /full returns { detail: Resume + score + parsed_*, pdf_url, pdf_filename }.
// Flattened here so callers consume a single object and avoid a second
// pdf-url round-trip.
export async function getResumeDetailFull(
  screeningId: string,
  resumeId: string
): Promise<ResumeDetailFull> {
  const res = await request<{
    detail: Resume & {
      profile: Application | null;
      score: Score | null;
      parsed_text: string | null;
      parsed_data: Record<string, unknown> | null;
      page_count: number | null;
      char_count: number | null;
    };
    pdf_url: string | null;
    pdf_filename: string | null;
  }>(`/api/screenings/${screeningId}/results/${resumeId}/full`);

  return {
    ...res.detail,
    profile:res.detail.profile ?? null,
    pdf_url: res.pdf_url,
    pdf_filename: res.pdf_filename,
  };
}

export async function getResumePdfUrl(
  screeningId: string,
  resumeId: string
): Promise<{ url: string; filename: string }> {
  return request<{ url: string; filename: string }>(
    `/api/screenings/${screeningId}/results/${resumeId}/pdf-url`
  );
}

/**
 * Mints a signed Storage URL for a resume file via the backend, which
 * verifies ownership/membership and that `path` sits under the owner's
 * `{owner_id}/{screening_id}/` prefix before signing with the service key.
 * Replaces minting signed URLs client-side with the caller's own JWT, which
 * a viewer's JWT can no longer do once the bucket policy is scoped per-user.
 */
export async function getResumeFileUrl(
  screeningId: string,
  path: string
): Promise<string> {
  const r = await request<{ url: string }>(
    `/api/v1/screenings/${screeningId}/file-url`,
    { method: "POST", body: JSON.stringify({ path }) }
  );
  return r.url;
}

/**
 * Combined resume detail + signed PDF URL in a single round-trip. Used by
 * the resume-detail route loader to avoid the dependent-fetch waterfall the
 * component would otherwise create (detail → screening → pdf-url).
 */
export async function getResumeFull(
  screeningId: string,
  resumeId: string
): Promise<{
  detail: Resume & { score: Score | null };
  pdf_url: string | null;
  pdf_filename: string | null;
}> {
  return request<{
    detail: Resume & { score: Score | null };
    pdf_url: string | null;
    pdf_filename: string | null;
  }>(`/api/screenings/${screeningId}/results/${resumeId}/full`);
}

export async function getBatchProgress(screeningId: string): Promise<BatchProgress> {
  return request<BatchProgress>(`/api/screenings/${screeningId}/batch-progress`);
}

// Export the screening results as an Excel (.xlsx) file. Accepts the same
// filter/sort state as getResults so the spreadsheet matches exactly what the
// user sees in the candidate table. page/page_size are stripped — export spans
// the full filtered set, not a single page. Returns the binary blob plus the
// server-suggested filename (from Content-Disposition; null when absent or
// unexposed cross-origin, so callers fall back).
// export async function exportResults(
//   screeningId: string,
//   params: CandidateQueryState | { page?: number; page_size?: number } = {},
// ): Promise<{ blob: Blob; filename: string | null }> {
//   const qs =
//     "search" in params || "stage" in params || "sort" in params
//       ? toRequestParams(params as CandidateQueryState)
//       : new URLSearchParams();
//   qs.delete("page");
//   qs.delete("page_size");
//   const query = qs.toString();

//   const authHeaders = await getAuthHeader();
//   const res = await fetch(
//     `${API_BASE}/api/v1/screenings/${screeningId}/export${query ? `?${query}` : ""}`,
//     {
//       method: "GET",
//       headers: authHeaders,
//     },
//   );
//   if (!res.ok) {
//     if (res.status === 401) clearSessionHint();
//     throw new Error("Export failed");
//   }
//   const disposition = res.headers.get("Content-Disposition");
//   const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
//   const filename = match ? decodeURIComponent(match[1].trim()) : null;
//   return { blob: await res.blob(), filename };
// }

// Download a single candidate's scorecard. Returns the file blob plus the
// server-suggested filename (parsed from Content-Disposition; null when the
// header is absent or unexposed cross-origin, so callers fall back).
export async function downloadScorecard(
  scoreId: string,
): Promise<{ blob: Blob; filename: string | null }> {
  const authHeaders = await getAuthHeader();
  const res = await fetch(`${API_BASE}/api/v1/scores/${scoreId}/download-scorecard`, {
    method: "GET",
    headers: authHeaders,
  });
  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    throw new Error("Failed to download scorecard");
  }
  const disposition = res.headers.get("Content-Disposition");
  const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].trim()) : null;
  return { blob: await res.blob(), filename };
}

export async function downloadVoiceScorecard(
  screeningId: string,
  applicationId: string,
): Promise<{ blob: Blob; filename: string | null }> {
  const authHeaders = await getAuthHeader();
  const res = await fetch(
    `${API_BASE}${voicePath(screeningId)}/candidates/${encodeURIComponent(applicationId)}/scorecard/download`,
    {
      method: "GET",
      headers: authHeaders,
    },
  );

  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    const body = await res.json().catch(() => ({}));
    throw toApiError(body, res.status);
  }

  const disposition = res.headers.get("Content-Disposition");
  const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].trim()) : null;
  return { blob: await res.blob(), filename };
}

export async function deleteScreening(id: string): Promise<void> {
  return request<void>(`/api/v2/screenings/${id}`, { method: "DELETE" });
}

// Update a screening's rubric. Backend endpoint TBD — assumes PATCH /rubric
// accepting the same shape as createJob.rubric. Does not trigger rescoring on
// its own; pair with rescoreScreening() below.
export async function updateRubric(
  screeningId: string,
  rubric: Rubric,
): Promise<Screening> {
  return request<Screening>(`/api/screenings/${screeningId}/rubric`, {
    method: "PATCH",
    body: JSON.stringify({ rubric }),
  });
}

// Re-score resumes in the screening against the current rubric.
// Backend endpoint TBD — assumes POST /rescore which kicks off a new batch
// and returns the new batch_id. The UI then polls batch-progress as usual.
// Pass `resume_ids` to rescore a subset; omit/empty to rescore all.
export async function rescoreScreening(
  screeningId: string,
  body?: { resume_ids?: string[] },
): Promise<{ screening_id: string; batch_id: string; total_resumes: number }> {
  return request<{ screening_id: string; batch_id: string; total_resumes: number }>(
    `/api/v1/scores/${screeningId}/rescore`,
    {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    },
  );
}

// Persist the full stages configuration for a screening. Backend contract:
// POST /api/v2/screenings/:id/save-stages with the StagesMap as the raw body
// (not wrapped). Always send the complete current map — the endpoint
// replaces, not merges.

// ─── Billing ─────────────────────────────────────────────────────────────────

export async function getPlans(): Promise<import("@/types").PlanSpec[]> {
  const res = await request<{ plans: import("@/types").PlanSpec[] }>("/api/billing/plans");
  return res.plans;
}

/** What checkout will actually charge, straight from the server. */
export interface BillingQuote {
  plan: string;
  cycle: "monthly" | "yearly";
  /** "USD" everywhere, "INR" in India. Never anything else. */
  currency: BillingCurrency;
  /** Minor units (cents or paise) — what Razorpay is handed. */
  amount_minor: number;
  /** Major units — what the customer reads. */
  amount_major: number;
  /** The canonical list price, always USD. */
  usd_amount: number;
  /** USD→INR rate applied, null when billing in USD. */
  fx_rate: number | null;
  /** False when we cannot take this payment (no gateway accepts this currency). */
  payable: boolean;
  /** Which gateway takes this charge: Razorpay for INR, PayPal for USD. */
  gateway: PaymentGateway | null;
  /** Public id the PayPal SDK is loaded with; set only when gateway is "paypal". */
  paypal_client_id: string | null;
  unavailable_reason: string | null;
}

export type PaymentGateway = "razorpay" | "paypal";

export async function getBillingQuote({
  plan,
  cycle,
}: {
  plan: string;
  cycle: "monthly" | "yearly";
}): Promise<BillingQuote> {
  const currency = detectBillingCurrency();
  return request<BillingQuote>(
    `/api/billing/quote?plan=${encodeURIComponent(plan)}&cycle=${cycle}` +
      `&currency=${encodeURIComponent(currency)}`,
  );
}

export interface RazorpayOrder extends BillingQuote {
  order_id: string;
  /** Razorpay's echo of amount_minor. */
  amount: number;
  key_id: string;
}

export async function createRazorpayOrder({
  plan,
  cycle,
}: {
  plan: string;
  cycle: "monthly" | "yearly";
}): Promise<RazorpayOrder> {
  // The currency is a hint: the server decides what it may mean, and
  // computes the amount itself. Nothing price-bearing is sent from here.
  const currency = detectBillingCurrency();
  return request<RazorpayOrder>(
    `/api/billing/razorpay/order?plan=${encodeURIComponent(plan)}&cycle=${cycle}` +
      `&currency=${encodeURIComponent(currency)}`,
    { method: "POST" },
  );
}

export async function verifyRazorpayPayment(data: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  /** Advisory only — the server grants the plan recorded on the order. */
  plan?: string;
}): Promise<{ success: boolean; plan: string }> {
  return request("/api/billing/razorpay/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export interface PayPalOrder extends BillingQuote {
  order_id: string;
}

export async function createPayPalOrder({
  plan,
  cycle,
}: {
  plan: string;
  cycle: "monthly" | "yearly";
}): Promise<PayPalOrder> {
  // Same rule as Razorpay: the server prices the order, nothing here does.
  const currency = detectBillingCurrency();
  return request<PayPalOrder>(
    `/api/billing/paypal/order?plan=${encodeURIComponent(plan)}&cycle=${cycle}` +
      `&currency=${encodeURIComponent(currency)}`,
    { method: "POST" },
  );
}

export interface PayPalCaptureResult {
  success: boolean;
  plan?: string;
  /** True when PayPal is still reviewing the payment; the plan upgrades once it clears. */
  pending?: boolean;
}

export async function capturePayPalOrder(orderId: string): Promise<PayPalCaptureResult> {
  return request<PayPalCaptureResult>("/api/billing/paypal/capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order_id: orderId }),
  });
}

export async function cancelSubscription(): Promise<{
  success: boolean;
  plan: string;
  previous_plan?: string;
  already_free?: boolean;
}> {
  return request("/api/v1/subscription/cancel", { method: "POST" });
}




export async function sumbitContactUsForm(
  data: { company_name: string; query: string },
  isEnterprise: boolean,
): Promise<void> {
  return request(`/api/contact/authenticated?isEnterprise=${isEnterprise}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
// ─── Voice Screening Round ─────────────────────────────────────────────────

function voicePath(screeningId: string): string {
  return `/api/v2/screenings/${encodeURIComponent(screeningId)}/voice`;
}

export async function generateVoiceConfig(
  screeningId: string,
): Promise<import("@/types").VoiceConfigResponse> {
  return request(`${voicePath(screeningId)}/generate-config`, { method: "POST" });
}

export async function generateQuestionPlan(
  screeningId: string,
  depth: InterviewDepth = "screening",
): Promise<import("@/types").GenerateQuestionPlanResponse> {
  return request(
    `${voicePath(screeningId)}/question-plan/generate?depth=${depth}`,
    { method: "POST" },
  );
}

export async function getVoiceConfig(
  screeningId: string,
): Promise<import("@/types").VoiceConfigResponse> {
  return request(`${voicePath(screeningId)}/config`);
}

export async function saveVoiceConfig(
  screeningId: string,
  config: import("@/types").VoiceConfig,
): Promise<import("@/types").VoiceConfigResponse> {
  return request(`${voicePath(screeningId)}/config`, {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

// ─── Round 1 browser interview (recruiter config + invites) ───────────────

export async function getInterviewConfig(
  screeningId: string,
): Promise<import("@/types").InterviewConfigResponse> {
  return request(`/api/v1/screenings/${screeningId}/interview/config`);
}

export async function saveInterviewConfig(
  screeningId: string,
  config: import("@/types").InterviewConfig,
): Promise<import("@/types").InterviewConfigResponse> {
  return request(`/api/v1/screenings/${screeningId}/interview/config`, {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

/** Invite every listed candidate to the Round 1 interview. Candidates not at
 * the configured entry stage, or already completed/scored, come back in the
 * response's `skipped` list rather than as an error. */
export async function createInterviewInvites(
  screeningId: string,
  resumeIds: string[],
  emailOverride?: string | null,
  resend = false,
): Promise<import("@/types").InterviewInviteResponse> {
  return request(`/api/v1/screenings/${screeningId}/interview/invites`, {
    method: "POST",
    body: JSON.stringify({
      resume_ids: resumeIds,
      ...(emailOverride != null ? { email_override: emailOverride } : {}),
      ...(resend ? { resend: true } : {}),
    }),
  });
}

// ─── Voice calls + scorecards (Phase 2) ────────────────────────────────────

export async function triggerVoiceCalls(
  screeningId: string,
  applicationIds: string[],
  scheduledAt?: string | null,
  phoneOverride?: string | null,
): Promise<import("@/types").TriggerCallsResponse> {
  if (!applicationIds?.length || applicationIds.some(id => !id?.trim())) {
    throw new Error("Select at least one valid application to call.");
  }
  if (phoneOverride && applicationIds.length !== 1) {
    throw new Error("A phone override requires exactly one selected application.");
  }
  if (scheduledAt != null) validateVoiceSchedule(scheduledAt);

  return request(`${voicePath(screeningId)}/calls`, {
    method: "POST",
    body: JSON.stringify({
      application_ids: applicationIds,
      ...(scheduledAt != null ? { scheduled_at: scheduledAt } : {}),
      ...(phoneOverride ? { phone_override: phoneOverride } : {}),
    }),
  });
}

function validateVoiceSchedule(scheduledAt: string): void {
  if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(scheduledAt) || !(Date.parse(scheduledAt) > Date.now())) {
    throw new Error("Pick a future time with a timezone offset.");
  }
}

export async function listVoiceCalls(screeningId: string): Promise<CallListItem[]> {
  const { calls } = await request<{ calls: CallListItem[] }>(`${voicePath(screeningId)}/calls`);
  return calls;
}

export async function cancelScheduledCall(
  screeningId: string,
  callId: string,
): Promise<void> {
  await request(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}`, {
    method: "DELETE",
  });
}

/** Move a still-scheduled call to a new time. 409 once it has started. */
export async function rescheduleVoiceCall(
  screeningId: string,
  callId: string,
  scheduledAt: string,
): Promise<void> {
  validateVoiceSchedule(scheduledAt);
  await request(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}/schedule`, {
    method: "PATCH",
    body: JSON.stringify({ scheduled_at: scheduledAt }),
  });
}

export async function listCallCandidates(
  screeningId: string,
  offset = 0,
  limit = 100,
  signal?: AbortSignal,
): Promise<import("@/types").CallCandidatesResponse> {
  const qs = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  return request(`${voicePath(screeningId)}/candidates?${qs.toString()}`, { signal });
}

export async function getCallCandidate(
  screeningId: string,
  applicationId: string,
): Promise<import("@/types").CallCandidateResponse> {
  return request(
    `${voicePath(screeningId)}/candidates/${encodeURIComponent(applicationId)}`,
  );
}

export async function getCallScorecard(
  screeningId: string,
  callId: string,
): Promise<import("@/types").CallScorecardDetail> {
  return request(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}/scorecard`);
}

export async function getCallTranscript(
  screeningId: string,
  callId: string,
): Promise<import("@/types").CallTranscriptResponse> {
  return request(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}/transcript`);
}

export async function overrideCallScorecard(
  screeningId: string,
  callId: string,
  body: import("@/types").ScorecardOverrideRequest,
): Promise<import("@/types").CallScorecardDetail> {
  const scorecard = await request<import("@/types").CallScorecardDetail>(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}/scorecard/override`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  queryClient.setQueryData(["call-scorecard", screeningId, callId], scorecard);
  await invalidateVoiceQueries(queryClient, screeningId, scorecard.application_id ? [scorecard.application_id] : undefined);
  return scorecard;
}

export async function getCallArtifacts(
  screeningId: string,
  callId: string,
): Promise<import("@/types").CallArtifactsResponse> {
  return request(`${voicePath(screeningId)}/calls/${encodeURIComponent(callId)}/artifacts`);
}

// ─── Share candidate report ────────────────────────────────────────────────

/** Queue the candidate's resume + voice report for email delivery. */
export async function shareCandidateReport(
  screeningId: string,
  resumeId: string,
  body: { emails: string[]; note?: string; oauth_connection_id?: string },
): Promise<void> {
  return request<void>(`/api/v1/screenings/${screeningId}/share-report`, {
    method: "POST",
    body: JSON.stringify({
      emails: body.emails,
      resume_ids: [resumeId],
      ...(body.note ? { note: body.note } : {}),
      ...(body.oauth_connection_id ? { oauth_connection_id: body.oauth_connection_id } : {}),
    }),
  });
}
