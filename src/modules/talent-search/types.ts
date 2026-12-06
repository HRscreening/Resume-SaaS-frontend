// Mirrors backend app/modules/talent_search/dtos.py and search_spec.py.

export type QuestionField = "must_have_skills" | "locations" | "min_years" | "work_mode" | "work_authorization";

export interface Option {
  id: string;
  label: string;
  description: string;
  patch: Record<string, unknown>;
}

export interface ClarifyingQuestion {
  field: QuestionField;
  question: string;
  options: Option[];
  allow_other: boolean;
}

export interface Answer {
  field: QuestionField;
  option_id?: string;
  other_text?: string;
}

export interface SpecLocation {
  country?: string | null;
  region?: string | null;
  city?: string | null;
}

export interface SearchSpec {
  role_title: string;
  seniority?: string | null;
  min_years?: number | null;
  max_years?: number | null;
  locations: SpecLocation[];
  work_mode: "onsite" | "hybrid" | "remote" | "any";
  must_have_skills: string[];
  nice_to_have_skills: string[];
  skill_synonyms: Record<string, string[]>;
  title_variants: string[];
  target_companies: string[];
  signals: string[];
  anti_signals: string[];
  work_authorization?: { country: string; sponsorship_offered: boolean } | null;
  timezone_overlap?: { base_tz: string; min_overlap_hours: number } | null;
}

// "searching" and "done" only appear on rows created before the sample/run split.
export type SearchStatus =
  | "draft" | "questions" | "sampling" | "sampled" | "running"
  | "completed" | "stopped_no_credits" | "failed" | "searching" | "done";

export interface ChatMessage {
  role: "user" | "agent";
  text: string;
  question?: ClarifyingQuestion;
  off_topic?: boolean; // a refusal; the JD and brief were not touched
}

export interface TalentSearch {
  id: string;
  status: SearchStatus;
  spec: SearchSpec;
  questions: ClarifyingQuestion[];
  provider_status: Record<string, string>;
  empty_hint: string | null;
  error: string | null;
  test_mode: boolean;
  target_count: number;
  found_count: number;
  screening_id: string | null;
  chat: ChatMessage[];
  calibration_skipped: boolean;
  verdicts_given: number;
  updated_at?: string | null; // an in-flight search not updated for a while was lost
  jd_text: string | null;
  jd_source: JdSource | null;
  jd_structured: TemplatedJD | null;
  jd_approved: boolean;
  jd_edited_since_approval: boolean;
  approval_missing: string[];
  can_undo: boolean;
  turns_left: number;
  jd_writes_left: number;
}

export type JdSource = "chat" | "upload" | "pasted";

export interface JdSection {
  order: number;
  title: string;
  description?: string | null;
  bullets: string[];
}

// Mirrors backend app/schemas/jd_template.py.
export interface TemplatedJD {
  job_title: string;
  job_summary?: string | null;
  company_name?: string | null;
  location?: string | null;
  employment_type?: string | null;
  salary?: string | null;
  work_arrangement?: string | null;
  department?: string | null;
  sections: JdSection[];
}

export interface SearchListItem {
  id: string;
  title: string;
  status: SearchStatus;
  updated_at: string | null;
  jd_source: JdSource | null;
  approved: boolean;
  found_count: number;
}

export interface ChatReply {
  kind: "question" | "draft_jd" | "revise_jd" | "off_topic";
  question?: ClarifyingQuestion | null;
  spec?: SearchSpec | null;
  summary?: string | null;
  message: string;
}

export interface ChatResponse {
  search: TalentSearch;
  reply: ChatReply;
}

export interface ChatRequest {
  search_id?: string;
  message: string;
  jd_text?: string;
}

export type Freshness = "fresh" | "recent" | "stale" | "unverified";

export type SkillVerdict = { verdict: "yes" | "no" | "unknown"; evidence: string };

/** One part of the fit score; the points of all factors add up to the score. */
export interface ScoreFactor {
  key: string;
  label: string;
  weight: number;
  points: number;
  level: string;
  reason: string;
}

export interface ScoreBreakdown {
  scored_by: "ai" | "rules";
  factors: ScoreFactor[];
}

export interface SearchResult {
  id: string;
  prospect_id: string;
  rank: number;
  score: number;
  fit_band: "strong" | "good" | "partial" | "weak";
  summary: string | null;
  skill_verdicts: Record<string, SkillVerdict>;
  verdict: "pending" | "shortlisted" | "rejected";
  reject_reason: string | null;
  full_name: string | null;
  headline: string | null;
  current_title: string | null;
  current_company: string | null;
  location: string | null;
  photo_url: string | null;
  linkedin_url: string | null;
  sources: string[];
  work_history: Array<{ title?: string | null; company?: string | null; start_date?: string | null; end_date?: string | null; current?: boolean; description?: string | null }>;
  skills: string[];
  total_years: number | null;
  tenure: { total_months: number; avg_months: number; current_months: number; role_count: number };
  switch_likelihood: "high" | "medium" | "low" | "unknown";
  raw_records?: Record<string, unknown> | null;
  is_sample: boolean;
  needs_review: boolean;
  freshness: Freshness;
  refreshed_at: string | null;
  contact_revealed: boolean;
  email_masked?: string | null;
  phone_masked?: string | null;
  score_breakdown?: ScoreBreakdown | null;
}

export interface Coverage {
  providers: Record<string, { returned: number; fields: Record<string, number> }>;
  cross_provider_duplicates: number;
}

export interface PoolEntry {
  entry_id: string;
  added_at: string | null;
  result_id: string | null;
  score: number | null;
  fit_band: SearchResult["fit_band"] | null;
  summary: string | null;
  verdict: SearchResult["verdict"] | null;
  prospect_id: string;
  full_name: string | null;
  headline: string | null;
  current_title: string | null;
  current_company: string | null;
  location: string | null;
  linkedin_url: string | null;
  freshness: Freshness;
  contact_revealed: boolean;
  email_masked: string | null;
  phone_masked: string | null;
  status: "new" | "shortlisted" | "invited" | "applied" | "contacted" | "rejected";
  outreach: OutreachStatus | null;
  search_id: string | null;
  skill_verdicts: Record<string, SkillVerdict>;
  must_have_skills: string[];
  photo_url: string | null;
  sources: string[];
  refreshed_at: string | null;
  score_breakdown?: ScoreBreakdown | null;
}

export type PoolStatus = PoolEntry["status"];
// invited and applied are set by the system only; the API rejects them on a manual change.
export type ManualPoolStatus = Exclude<PoolStatus, "invited" | "applied">;

export interface OutreachStep {
  subject: string;
  body: string;
}

export interface OutreachStatus {
  enrollment_id: string;
  status: "active" | "completed" | "applied" | "unsubscribed" | "stopped" | "send_failed";
  sent_steps: number;
  total_steps: number;
  stop_reason: string | null;
}

export interface OutreachPreviewStep {
  subject: string;
  html: string;
  send_at_offset_days: number;
}

export interface OutreachPreview {
  steps: OutreachPreviewStep[];
  recipient_email_masked: string | null;
  sender_email: string | null;
}

export type SkipReason = "no_email" | "suppressed" | "already_invited" | "not_found";

export interface StartSequenceResult {
  started: string[];
  skipped: { pool_entry_id: string; reason: SkipReason }[];
}

export interface TalentSettings {
  hide_photos: boolean;
}

export interface RevealedContact {
  email: string | null;
  phone: string | null;
  vendor: string;
}

export interface JobOption {
  id: string;
  title: string;
}
