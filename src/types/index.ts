// ─── Auth / Profile ──────────────────────────────────────────────────────────

import type { GuideId } from "@/guides";

// BUSINESS is a legacy label retained in the DB enum so older rows
// written before the BUSINESS → PLUS rename still deserialize cleanly.
// New writes use PLUS.
export type SubscriptionPlan = "FREE" | "LITE" | "PRO" | "BUSINESS" | "ENTERPRISE" | "PLUS" | "UNLIMITED";
export type PlanType = SubscriptionPlan;

export type AccountRole = "owner" | "viewer";
export interface ActiveAccount {
  owner_id: string;
  owner_name: string | null;
  role: AccountRole;
}


export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  reported_role: string | null;
  company_name: string | null;
  plan: SubscriptionPlan;
  onboarding_completed: boolean;
  guide: Partial<Record<GuideId, "completed" | "skipped">> | null;
  stripe_customer_id: string | null;
  active_account?: ActiveAccount;
  created_at: string;
  updated_at: string;
}

export interface Counter {
  key: string;
  label: string;
  value: number;
}

export interface UsageResponse {
  resumes_processed: number;
  resumes_scored: number;
  screenings_created: number;
  quota_limit: number | null;
  quota_remaining: number | null;
  plan: SubscriptionPlan;
  month: string;
  unlimited?: boolean;
  totals?: Counter[];
  /**
   * Voice calls placed in the current allowance period, counted from the call
   * records — the same count that refuses the next dial, so this is never a
   * different number from what the backend enforces.
   */
  voice_calls_made?: number;
  /** Null when the plan has no cap. */
  voice_calls_limit?: number | null;
  voice_calls_remaining?: number | null;
  /**
   * Cadence of the VOICE allowance specifically. It can differ from the resume
   * cadence on the same plan: Free's 50 analyses never refill, its 3 calls do.
   */
  voice_calls_period?: "monthly" | "lifetime";
  /** AI interviews started this month (first joins), as enforced. */
  interviews_made?: number;
  /** Null when the plan has no cap. */
  interviews_limit?: number | null;
  interviews_remaining?: number | null;
}

// Plan catalog — fetched from GET /api/billing/plans. Single source of
// truth lives in backend/app/core/plan.py PLAN_SPECS. display_features are
// f-strings off the numeric fields below, so a plan can't advertise a cap
// it doesn't enforce.
export interface PlanSpec {
  key: SubscriptionPlan;
  display_name: string;
  /** Absent on ENTERPRISE, which is custom-priced and sold as contact-sales. */
  price_monthly_usd?: number;
  yearly_price_monthly_usd?: number;
  credit_limit:number
  price_monthly_inr?: number;
  price_label: string;
  yearly_price_label: string;
  razorpay_amount_paise: number;
  max_resumes_per_month: number;
  max_batch_size: number;
  /** "Active roles": live screenings held at once, not a monthly allowance. */
  max_screenings: number;
  /** Voice screening calls per allowance period. */
  max_voice_calls_per_month: number;
  /** AI job-description generations per allowance period. */
  max_jd_creations_per_month: number;
  /** Simultaneous live voice calls, not a monthly quota. */
  max_concurrent_calls: number;
  data_retention_days: number;
  /**
   * "lifetime" for the Free trial (allowances are totals that never refill)
   * or "monthly" for paid plans (reset each calendar month, no rollover).
   * The backend derives display_features from this, so never restate the
   * cadence in the UI — render the feature strings verbatim.
   */
  quota_period: "lifetime" | "monthly";
  scoring_models: string[];
  export_formats: string[];
  api_access: boolean;
  display_features: string[];
}

// ─── Rubric ──────────────────────────────────────────────────────────────────

export interface Subcategory {
  name: string;
  weight: number; // 1–5 importance (1=low, 5=critical); normalised to weights during scoring
  description: string;
  is_non_negotiable?: boolean;
  is_external_context?: boolean;
}

export interface RubricCategory {
  name: string;
  // weight: number; // 0–100, of overall
  subcategories: Subcategory[];
}

export interface Rubric {
  categories: RubricCategory[];
  threshold_score: number;
  source: "AI" | "MANUAL" | "COMBINED";
  domain?: string;
  seniority_level?: string;
  job_category?: string;
  job_market_scope?: string;
}

// Keep for backward compat with score breakdown
export type CriterionType = "must" | "should" | "nice";
export interface RubricCriterion {
  name: string;
  type: CriterionType;
  weight: number;
  description: string;
}

// ─── Screenings ───────────────────────────────────────────────────────────────

export type ScreeningStatus = "draft" | "pending" | "processing" | "completed" | "failed";

export interface StageConfig {
  color: string;
  index: number;
}

export type StagesMap = Record<string, StageConfig>;

export interface Screening {
  id: string;
  user_id: string;
  title: string;
  raw_jd_text: string;
  jd_url: string | null;
  rubric: Rubric | null;
  status: ScreeningStatus;
  total_resumes: number;
  scored_resumes_cnt: number;
  applications_cnt:number
  avg_score: number | null;
  stages?: StagesMap;
  created_at: string;
  updated_at: string;
  parsing_batch_ids: string[] | null;
}

// export interface ScreeningListItem {
//   id: string;
//   title: string;
//   total_applications: number;
//   screened_applications: number;
//   avg_score: number | null;
//   last_accessed_at: string | null;
//   created_at: string;
// }
// export interface ScreeningListItem {
//   id: string;
//   title: string;
//   status: ScreeningStatus;
//   total_applications: number;
//   screened_applications: number;
//   total_resumes: number;
//   scored_resumes: number;
//   avg_score: number | null;
//   created_at: string;
// }

// ─── Resumes & Scores ────────────────────────────────────────────────────────

export type ResumeStatus =
  | "UPLOADED"
  | "QUEUED_FOR_PARSING"
  | "PARSING_IN_PROGRESS"
  | "PARSED"
  | "QUEUED_FOR_SCORING"
  | "SCORING_IN_PROGRESS"
  | "SCORED"
  | "ERROR";

export interface CriterionScore {
  criterion: string;
  category: string;
  score: number; // 1–10
  confidence: "high" | "medium" | "low";
  evidence: string[];
  explanation: string;
}

export interface Score {
  id: string;
  resume_id: string;
  overall_score: number; // 0–100
  rank: number | null;
  breakdown: CriterionScore[];
  overall_summary: string;
  strengths: string[] | null;
  missing_elements: string[] | null;
  processing_time_ms: number;
  created_at: string;
}

export interface Resume {
  id: string;
  screening_id: string;
  original_filename: string;
  candidate_name: string | null;
  candidate_email: string | null;
  candidate_phone: string | null;
  candidate_current_job: string | null;
  status: ResumeStatus;
  error_message: string | null;
  created_at: string;
}

export interface CategoryScore {
  category: string;
  avg_score: number;     // 0–10
  criteria_count: number;
}

// Hiring pipeline stage. Backend sends a free-form label (e.g. "Applied",
// "Shortlisted"); we keep it as a string and pin a known set of options in
// the UI for the dropdown. New stages added server-side surface automatically
// — they just won't appear as preset options until added to STAGES.
export type HiringStage = string;

export interface CandidateVoiceSummary {
  score: number | null;
  status: CallDisplayStatus | null;
  recommendation: "advance" | "hold" | "reject" | null;
}

export interface CandidateInterviewSummary {
  eligibility: InterviewEligibility;
  eligibility_reason: string | null;
  can_invite: boolean;
  invite_block_reason: string | null;
  session_status: string | null;
  invite_url: string | null;
  score: number | null;
  recommendation: "advance" | "hold" | "reject" | null;
  is_partial: boolean;
}

export interface RankedCandidate {
  rank: number;
  resume_id: string;
  score_id: string;
  filename: string;
  candidate_name: string | null;
  candidate_email: string | null;
  candidate_phone: string | null;
  candidate_current_job: string | null;
  overall_score: number;
  category_scores: CategoryScore[];
  overall_summary: string;
  stage?: HiringStage;
  voice: CandidateVoiceSummary;
  interview: CandidateInterviewSummary;
}

export interface PaginatedResults {
  items: RankedCandidate[];
  page: number;
  page_size: number;
  total: number;
}

// ─── Candidate Query (filter / sort / search) ────────────────────────────────

export interface RangeFilter {
  min?: number;
  max?: number;
}

// Sort fields are either fixed columns ("overall_score", "candidate_name",
// "stage") or a per-rubric-category score prefixed with "cat:". Backend is
// expected to parse the prefix and resolve the category by name.
export type SortField = "overall_score" | "candidate_name" | "stage" | `cat:${string}` ;

export interface SortRule {
  field: SortField;
  direction: "asc" | "desc";
}

// Match tier filter values mirror src/lib/tier.ts TIERS so the chip in the
// table column and the filter dropdown stay in sync.
export type MatchTierId = "strong" | "potential" | "risky" | "poor";

export interface CandidateQueryState {
  page?: number;
  limit: number;
  search: string;
  stage: string[];
  match: MatchTierId[];
  overall_score?: RangeFilter;
  // Keyed by rubric category name. Stored exactly as it appears in the rubric.
  category_scores: Record<string, RangeFilter>;
  sort: SortRule[];
}

// ─── Batch Progress ──────────────────────────────────────────────────────────

export interface SkippedFile {
  filename: string;
  error_code: string;
  reason: string;
}

export type ResumeStage = "queued" | "parsing" | "parsed" | "scoring" | "scored" | "error";

export interface FileProgress {
  resume_id: string;
  filename: string;
  status: string;
  stage: ResumeStage;
  error: string | null;
}

export interface BatchProgress {
  id: string;
  screening_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  total_files: number;
  parsed_count: number;
  scored_count: number;
  failed_count: number;
  processed_files: number;
  percentage: number;
  skipped_files: SkippedFile[];
  per_file_results: FileProgress[];
  completed_at: string | null;
}

// ─── API Request / Response Wrappers ─────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ─── UI State ────────────────────────────────────────────────────────────────

export interface WizardStep {
  id: number;
  label: string;
  completed: boolean;
}

export type ToastType = "success" | "error" | "info";

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

// ─── Voice Screening Round ─────────────────────────────────────────────────

export interface QuestionPlanItem {
  text: string;
  competency_ref: string;
  expected_signals: string[];
  // Hindi wording, filled in by the server when the job is set to Hindi and
  // editable here. Absent for English jobs.
  text_hi?: string | null;
  // The recruiter's own words on what a strong answer contains and how to
  // mark it. Scorer-only: never spoken to the candidate. Used by the Round 1
  // browser interview; absent on plans saved before these fields existed.
  expected_answer?: string | null;
  grading_notes?: string | null;
  // Relative importance when rolling up the score (1-5). Defaults to 1.
  weight?: number;
}

// English accent of the agent's voice. The ElevenLabs voice behind each
// option lives in the agent's environment; the job only stores the choice.
// Ignored when the interview language is Hindi.
export type VoiceAccent = "us" | "in";

export interface VoiceSettings {
  accent: VoiceAccent;
}

export interface CallingWindow {
  start: string; // "HH:MM"
  end: string;   // "HH:MM"
  tz: string;
}

export interface RetryPolicy {
  max_attempts: number;
  backoff: "exponential" | "linear" | "fixed";
}

export interface QualificationConfig {
  budget_cap?: number | null;
  budget_band_pct?: number;
  work_model?: "remote" | "onsite" | "hybrid" | null;
  job_city?: string | null;
  relocation_required?: boolean;
  distance_threshold_km?: number;
  ask_notice?: boolean;
  ask_compensation?: boolean;
  ask_location?: boolean;
  role_facts?: string[];
}

// "interview": 8-12 questions for the segmented, hour-long Round 1 browser
// interview — distinct from the phone round's screening/deep_dive depths,
// but generated by the same JD+rubric question-plan generator (depth param).
export type InterviewDepth = "screening" | "deep_dive" | "interview";

export type InterviewLanguage = "en" | "hi";

export interface VoiceConfig {
  enabled: boolean;
  question_plan: QuestionPlanItem[];
  // Company the agent names when introducing itself. Falls back to the parsed
  // JD's company; without either, calls are blocked (the greeting would be
  // generic and read as a spam call).
  hiring_company?: string | null;
  voice: VoiceSettings;
  // Language the interview is conducted in. Read when each call is placed, so
  // changing it affects calls dialled afterwards, not one already running.
  language: InterviewLanguage;
  calling_window: CallingWindow;
  default_country_code: string;
  retry_policy: RetryPolicy;
  max_concurrent_calls_override: number | null;
  qualification?: QualificationConfig | null;
  /** Screening: 3-4 quick fit questions. Deep dive: 5-6 technical, role-level. */
  interview_depth?: InterviewDepth;
}

export interface VoiceConfigResponse {
  screening_id: string;
  voice_config: VoiceConfig | null;
}

export interface GenerateQuestionPlanResponse {
  question_plan: QuestionPlanItem[];
  // Detected from the JD; UI defaults ask_location off for remote roles.
  is_remote_job: boolean;
  role_facts?: string[];
}

// ─── Round 1 browser interview (recruiter config + invites) ───────────────

// "coding" and "system_design" are accepted by the schema so a config written
// today survives those surfaces landing later, but the API refuses to enable
// either one: neither has a work surface yet. The UI must offer them only as
// disabled, "Coming soon" options.
export type InterviewMode = "open" | "coding" | "system_design";

export interface InterviewConfig {
  enabled: boolean;
  mode: InterviewMode;
  target_minutes: number;
  cap_minutes: number;
  question_plan: QuestionPlanItem[];
  hiring_company?: string | null;
  voice: VoiceSettings;
  // JD-derived facts the agent may share when the candidate asks. Distinct
  // from qualification.role_facts on the phone round's config: separate
  // rounds, separate lists.
  role_facts: string[];
  // The kanban stage that makes a candidate eligible for an invite.
  entry_stage: string;
  // Recorded on the session and stated in the brief once a work surface
  // exists. Inert in open mode today.
  ai_assistance: "closed" | "open";
}

export interface InterviewConfigResponse {
  screening_id: string;
  config: InterviewConfig;
}

export interface InterviewInviteItem {
  resume_id: string;
  candidate_name: string | null;
  invite_url: string;
  // Whether the candidate was actually emailed their link. False means the
  // invite exists and works, but nobody has told them: no address on the
  // resume, or the mail provider declined.
  emailed?: boolean;
}

// Why a candidate can or cannot be invited to the interview round. The server
// decides (backend app/modules/interview/eligibility.py) so the button and
// the invite endpoint always agree.
export type InterviewEligibility =
  | "eligible" | "no_screen" | "screen_in_progress" | "screen_not_completed"
  | "withdrawn" | "no_score";

export interface InterviewResultCandidate {
  resume_id: string;
  candidate_name: string | null;
  eligibility: InterviewEligibility;
  reason: string;
  can_invite: boolean;
  invite_block_reason: string | null;
  // Latest interview session status, or null when never invited.
  session_status: string | null;
  // Present while the candidate can still open their interview.
  invite_url: string | null;
}

export interface InterviewInviteResponse {
  invites: InterviewInviteItem[];
  // resume_ids that were not invited: not at the entry stage, or already
  // completed/scored (re-inviting a finished candidate would let them retake it).
  skipped: string[];
}

// ─── Voice calls + scorecards (Phase 2) ────────────────────────────────────

export type CallStatus =
  | "QUEUED" | "DIALING" | "IN_PROGRESS"
  | "NO_ANSWER" | "BUSY" | "VOICEMAIL" | "DROPPED" | "FAILED"
  | "COMPLETED" | "QUEUED_FOR_SCORING" | "SCORING" | "SCORED" | "ERROR";

export type CallDisplayStatus =
  | "queued" | "calling" | "in_interview" | "processing" | "ready"
  // The candidate said they are not going ahead. Distinct from "ready": the
  // interview stopped early by their choice, so there is no competency score
  // and the job is not waiting on anything.
  | "withdrawn"
  // Ended before every planned question was covered. Scored on the answers
  // given, or carries no score when there were none.
  | "quit_midway"
  | "unreachable";

export type RecordingStatus = "none" | "processing" | "ready" | "failed";

export interface CallListItem {
  id: string;
  resume_id: string;
  candidate_name: string | null;
  phone_e164: string;
  status: CallStatus;
  display_status: CallDisplayStatus;
  display_detail: string | null;
  recording_status: RecordingStatus | null;
  attempt_no: number;
  provider: string | null;
  duration_seconds: number | null;
  has_transcript: boolean;
  error_message: string | null;
  voice_score: number | null;
  recommendation: string | null;
  is_partial: boolean;
  /** The candidate asked to be called back and the agent booked this
   *  call. Distinguishes "the candidate pushed it" from "HR scheduled
   *  it", which otherwise look identical. */
  rescheduled_by_candidate?: boolean;
  reschedule_no?: number;
  reschedule_requested_time?: string | null;
  /** Where the line dropped, when it did. */
  interruption_stage?: "opening" | "mid_interview" | "closing" | null;
  /** A continuation call is queued for this interview. */
  is_resuming?: boolean;
  resume_attempt?: number;
  questions_remaining?: number;
  resume_score: number | null;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SkippedResume {
  resume_id: string;
  candidate_name: string | null;
  candidate_phone: string | null;
  code: VoiceEligibilityCode;
  reason: string;
}

export type VoiceEligibilityCode =
  | "callable"
  | "recall"
  | "voice_round_not_ready"
  | "candidate_not_found"
  | "candidate_not_in_screening"
  | "no_phone"
  | "invalid_phone"
  | "already_in_progress"
  | "scheduled_time_in_past"
  | "outside_calling_window"
  | "quota_exceeded"
  | "duplicate_resume_id"
  | "phone_override_not_allowed";

/** @deprecated Use VoiceEligibilityCode. */
export type CandidateCallReason = VoiceEligibilityCode;

export interface CallCandidate {
  resume_id: string;
  candidate_name: string | null;
  candidate_phone: string | null;
  phone_e164: string | null;
  eligible: boolean;
  reason_code: VoiceEligibilityCode;
  reason: string;
  last_call_id: string | null;
  last_call_status: CallDisplayStatus | null;
  voice_score: number | null;
}

export interface CallCandidatesResponse {
  voice_ready: boolean;
  hiring_company?: string | null;
  default_country_code: string;
  candidates: CallCandidate[];
  has_more: boolean;
  next_offset: number | null;
}

/** Compact eligibility data returned by the single-candidate Phone-tab API. */
export interface VoiceCandidateSummary {
  candidate_phone: string | null;
  phone_e164: string | null;
  eligible: boolean;
  reason_code: VoiceEligibilityCode;
  reason: string;
}

/** Compact latest-call projection used by the Phone tab. The full call model
 * remains available from GET /voice/calls for call-management screens. */
export interface CandidateLatestCall {
  id: string;
  display_status: CallDisplayStatus;
  display_detail: string | null;
  duration_seconds: number | null;
  has_transcript: boolean;
  recording_status: RecordingStatus | null;
  attempt_no: number;
  is_partial: boolean;
  interruption_stage: "opening" | "mid_interview" | "closing" | null;
  questions_remaining: number | null;
  scheduled_at: string | null;
  ended_at: string | null;
  rescheduled_by_candidate: boolean;
  reschedule_no: number;
  reschedule_requested_time: string | null;
}

export interface CallCandidateResponse {
  voice_ready: boolean;
  candidate: VoiceCandidateSummary;
  latest_call: CandidateLatestCall | null;
}

export interface TriggerCallsResponse {
  created: CallListItem[];
  skipped: SkippedResume[];
}

export interface CallsListResponse {
  calls: CallListItem[];
}

export interface TranscriptTurn {
  speaker: "agent" | "candidate";
  text: string;
  timestamp: number | null;
}

export interface CallTranscriptResponse {
  call_id: string;
  available: boolean;
  transcript: TranscriptTurn[];
}

export interface ScoreDriverCategory {
  name: string;
  weight_pct: number;
  avg_score: number;
  contribution_points: number;
  delta_points: number;
  direction: "positive" | "negative" | "neutral";
}

export interface ScoreDriverCriterion {
  criterion: string;
  category: string;
  score: number;
  impact_points: number;
}

export interface ScoreDrivers {
  baseline: number;
  overall_score: number;
  categories: ScoreDriverCategory[];
  positive_drivers: ScoreDriverCriterion[];
  negative_drivers: ScoreDriverCriterion[];
}

export interface QualificationFacts {
  current_ctc: string | null;
  expected_ctc: string | null;
  ctc_in_band: boolean | null;
  notice_period: string | null;
  candidate_location: string | null;
  relocation_willing: boolean | null;
}

export interface Qualification {
  verdict: "qualified" | "needs_review" | "not_a_fit";
  verdict_reason: string;
  facts: QualificationFacts;
  interest_summary: string;
  role_read: string[];
  flags: string[];
  reschedule_requested: string | null;
}


export interface CallCategoryScore {
  category: string;
  score: number;   
}

export interface CallScorecardDetail {
  call_id: string;
  resume_id: string;
  candidate_name: string | null;
  status: CallStatus;
  score_id: string | null;
  stage: string | null;
  overall_score: number | null;
  resume_score: number | null;
  recommendation: string | null;
  breakdown: unknown[];
  categrory_scores: CallCategoryScore[] | null;
  grounding_data: unknown[];
  overall_summary: string | null;
  strengths: string[] | null;
  missing_elements: string[] | null;
  flags: string[] | null;
  is_partial: boolean;
  reviewer_override: Record<string, unknown> | null;
  recording_url: string | null;
  score_drivers: ScoreDrivers | null;
  qualification: Qualification | null;
}

export interface ScorecardOverrideRequest {
  overall_score?: number;
  recommendation?: "advance" | "hold" | "reject";
  notes?: string;
}

export interface CallArtifactsResponse {
  call_id: string;
  recording_status: RecordingStatus;
  recording_download_url: string | null;
  transcript_available: boolean;
  transcript_download_url: string | null;
}

// ─── Interview round authoring (Task 11) ───────────────────────────────────
// Mirrors backend/app/schemas/interview_round.py (the validated domain
// object) and backend/app/modules/interview/authoring/schemas.py (the HTTP
// envelopes). See .superpowers/sdd/2026-09-28-interview-round-authoring/
// api-contract.md for the endpoints these shapes ride on.

export type RoundStatus = "draft" | "published" | "archived";

// Set on the setup card (CandidateSetupCard), never by the assistant. The
// server refuses chat (409) and publish (422) until `confirmed` is true.
export interface RoundRequirements {
  camera: boolean;
  screen_share: boolean;
  confirmed: boolean;
}

// Deliberately has no `id`, unlike Question: a problem's examples are
// authored and revised as one set, never addressed individually. Do not add
// one back in — see the backend model's docstring for why.
export interface CodingExample {
  input: string;
  output: string;
  note?: string;
}

// Fields every question carries regardless of kind. Not exported on its own
// (no bare object of this shape exists over the wire) — SpokenQuestion and
// CodingQuestion each spell it out so the discriminated union below narrows
// cleanly on `kind` without an intersection type hiding the discriminant.
interface QuestionSpine {
  id: string;
  competency_ref: string;
  expected_answer: string;
  grading_notes: string;
  weight: number; // 1-5
  allocated_minutes: number; // >= 5
}

export interface SpokenQuestion extends QuestionSpine {
  kind: "spoken";
  prompt: string;
}

// The function the candidate implements. The platform generates the editor
// stub and the driver that calls it from this; each example's `input` is
// its arguments, one JSON value per line, and `output` the returned value.
// Absent on a question authored before the harness existed.
export interface FunctionSignature {
  name: string;
  params: { name: string; type: string }[];
  returns: string;
}

export interface CodingQuestion extends QuestionSpine {
  kind: "coding";
  title: string;
  statement_md: string;
  examples: CodingExample[];
  signature?: FunctionSignature;
}

// One coding question's hidden checks: inputs the candidate never sees,
// each with the output the question's reference solution produced when
// the server ran it. Only ever sent to the account that owns the round.
export interface JudgingSummary {
  verified: boolean;
  // Why it is not verified, written for a person. Null when it is.
  error: string | null;
  counts: Record<string, number>;
  tests: { category: string; input: string; expected: string }[];
  reference_solution: string;
}

// Discriminated union on `kind`. Narrow with `question.kind === "coding"`
// (or "spoken") before reading kind-specific fields.
export type Question = SpokenQuestion | CodingQuestion;

export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

// One row of GET /screenings/{id}/rounds — enough for a picker, no
// questions or chat history.
export interface RoundSummary {
  id: string;
  screening_id: string;
  title: string;
  status: RoundStatus;
  published_at: string | null;
  question_count: number;
  created_at: string;
  updated_at: string;
}

// The full round: everything the authoring screen needs to render the live
// draft (or a published round, read-only) plus its chat history.
export interface RoundResponse {
  id: string;
  screening_id: string;
  status: RoundStatus;
  published_at: string | null;
  title: string;
  total_minutes: number;
  overhead_minutes: number;
  requirements: RoundRequirements;
  questions: Question[];
  // The state of each coding question's hidden checks, keyed by question
  // id. A coding question that is not `verified` blocks publish.
  judging?: Record<string, JudgingSummary>;
  authoring_chat: ChatMessage[];
  // The hiring stage a candidate must reach to be eligible for this
  // round's invites. Served by the backend rather than duplicated here:
  // the same value decides who create_invites actually invites, so a
  // local copy could drift and show a candidate list drawn from a
  // different stage than the one the invite endpoint gates on.
  entry_stage: string;
  created_at: string;
  updated_at: string;
}

export interface ChatTurnResponse {
  round: RoundResponse;
  reply: string;
}

// ─── Interview round scorecards (flow-completion-contract.md, step 6) ──────
// Returned by the candidate-scoped interview result endpoint. Written by
// backend/app/workers/interview_tasks.py when a session finishes. The
// field shapes nested inside `breakdown` and `per_question` are loosely
// typed on purpose — render defensively rather than assuming a shape that
// has not shipped yet.

// Keyed by question id, same as `code` on InterviewScorecard below. Shape
// is whatever the scorer produced for that question; only a few fields are
// treated as known, everything else still renders through a generic
// fallback rather than being silently dropped.
export interface InterviewPerQuestionResult {
  score?: number | null;
  summary?: string | null;
  explanation?: string | null;
  evidence?: string[] | null;
  [key: string]: unknown;
}

// A single row of the overall rubric breakdown, parallel to the voice
// round's VoiceBreakdownItem (src/components/screening/voice/scorecard/
// CriterionBreakdown.tsx) but kept separate: the two scorecards are
// produced by different scorers and must not be assumed to share a wire
// shape just because they look similar.
export interface InterviewBreakdownItem {
  category?: string | null;
  criterion?: string | null;
  question?: string | null;
  score?: number | null;
  explanation?: string | null;
  evidence?: string[] | null;
  [key: string]: unknown;
}

// The candidate's submitted code for one coding question, read from
// interview_sessions.artifacts["code"]. `language` mirrors
// lib/interviewApi.ts's InterviewLanguage ("python" | "javascript")
// but is left as `string` here: this is read-only display of whatever the
// candidate's browser sent, and a value outside that union must still
// render rather than fail a type check at the API boundary.
export interface InterviewScorecardCode {
  language: string;
  source: string;
  // How this code did against the question's hidden checks: inputs the
  // candidate never saw. Absent when the question has none, or they could
  // not be run for this exact code.
  hidden_checks?: HiddenChecksCounts | null;
}

export interface HiddenChecksCounts {
  passed: number;
  total: number;
  by_category: Record<string, { passed: number; total: number }>;
  compile_error?: string | null;
}

// How long a question ran and why it ended, recorded by the server-paced
// interview. `reason` stays `string` so a value added later still renders.
export interface InterviewQuestionPacing {
  question_id: string | null;
  index: number;
  kind: string;
  seconds: number;
  budget_s: number;
  reason: "model" | "time_up" | "submitted" | "follow_ups" | string;
  agent_turns: number;
}

export interface InterviewScorecard {
  interview_session_id: string;
  resume_id: string;
  candidate_name: string | null;
  overall_score: number | null;
  recommendation: "advance" | "hold" | "reject" | null;
  // Not an edge case to gloss over: an interview that ended early scored on
  // partial evidence must read differently from a complete one. Every
  // surface that shows this scorecard must show this flag too.
  is_partial: boolean;
  completed_at: string | null;
  overall_summary: string | null;
  strengths: string[] | null;
  missing_elements: string[] | null;
  flags: string[] | null;
  breakdown: InterviewBreakdownItem[];
  per_question: Record<string, InterviewPerQuestionResult>;
  // Absent entirely, or empty, on an all-spoken round with no coding
  // question — never assume at least one entry.
  code: Record<string, InterviewScorecardCode> | null;
  // Absent on scorecards recorded before server-paced interviews shipped.
  pacing?: InterviewQuestionPacing[];
  // How fast the interviewer was, from the session's recorded metrics.
  // Absent or null on sessions recorded before the agent persisted it.
  latency?: InterviewLatencySummary | null;
}

// One latency component in milliseconds, as the agent summarised it.
export interface InterviewLatencyStat {
  avg_ms?: number;
  p50_ms?: number;
  p90_ms?: number;
  p95_ms?: number;
  max_ms?: number;
  n?: number;
}

// `e2e` is the wait the candidate felt: from the end of their speech to the
// interviewer's voice. `startup` is how long they waited for the first word.
// Other components (eou_delay, llm_ttft, tts_ttfb, ...) are present for
// diagnosis and left loosely typed.
export interface InterviewLatencySummary {
  e2e?: InterviewLatencyStat;
  startup?: { join_to_first_word_s?: number; connect_to_first_word_s?: number };
  [component: string]: unknown;
}

export interface InterviewCandidateResultResponse {
  round_state: "none" | "draft" | "published";
  round_id: string | null;
  candidate: InterviewResultCandidate;
  scorecard: InterviewScorecard | null;
}
