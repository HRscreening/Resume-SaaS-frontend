export interface Subcategory {
  name: string;
  weight: number; // 1–5 importance (1=low, 5=critical); normalised to weights during scoring
  description: string;
  is_must_have?: boolean;
  is_non_negotiable?: boolean;
  is_external_context?: boolean;
}

export interface RubricCategory {
  name: string;
  weight: number; // 0–100, of overall
  subcategories: Subcategory[];
}


export interface Rubric {
  categories: RubricCategory[];
  threshold_score: number;
  source: "AI" | "MANUAL" | "COMBINED";
  domain?: string;
  seniority_level?: string;
}

export type ScreeningStatus = "draft" | "pending" | "processing" | "completed" | "failed";

export interface StageConfig {
  color: string;
  index: number;
}

export type StagesMap = Record<string, StageConfig>;


// export interface ScreeningListItem {
//   id: string;
//   title: string;
//   total_applications: number;
//   screened_applications: number;
//   avg_score: number | null;
//   last_accessed_at: string | null;
//   created_at: string;
//   archived_at?: string | null;
//   deleted_at?: string | null;
// }


export interface Screening {
  id: string;
  title: string;
  jd_url: string | null;
  rubric: Rubric | null;
  parsed_cnt: number;
  screened_cnt: number;
  // Optional: older API builds don't send these.
  /** Every resume on the job, whatever its state. */
  received_cnt?: number;
  /** Uploaded, not yet read or scored. */
  processing_cnt?: number;
  failed_cnt?: number;
  /** Candidates who finished a voice screen. */
  voice_done_cnt?: number;
  stages?: StagesMap;
  created_at: string;
  last_accessed_at: string | null;
  archived_at?: string | null;
  deleted_at?: string | null;

}

// export interface Screening {
//   id: string;
//   user_id: string;
//   title: string;
//   raw_jd_text: string;
//   jd_url: string | null;
//   rubric: Rubric | null;
//   status: ScreeningStatus;
//   total_resumes: number;
//   scored_resumes_cnt: number;
//   applications_cnt: number
//   avg_score: number | null;
//   stages?: StagesMap;
//   created_at: string;
//   updated_at: string;
//   parsing_batch_ids: string[] | null;
// }

export type SingleProgressBar = {
  title: string;
  description?: string;
  value: number;
  color: string;
};






export type MatchTierId = "strong" | "potential" | "risky" | "poor";

export interface RangeFilter {
  min?: number;
  max?: number;
}

export type SortField = "overall_score" | "candidate_name" | "stage" | `cat:${string}`;

export interface SortRule {
  field: SortField;
  direction: "asc" | "desc";
}

export interface CandidateQueryState {
  cursor: string | null;
  limit: number;
  search: string;
  stage: string[];
  match: MatchTierId[];
  overall_score?: RangeFilter;
  // Keyed by rubric category name. Stored exactly as it appears in the rubric.
  category_scores: Record<string, RangeFilter>;
  sort: SortRule[];
}




export type HiringStage = string;



export interface CategoryScore {
  category: string;
  avg_score: number;     // 0–10
  criteria_count: number;
}

export type Recommendation = "advance" | "hold" | "reject";

export interface CandidateVoiceSummary {
  score: number | null;
  status: string | null;
  recommendation: Recommendation | null;
}

export type InterviewEligibility =
  | "eligible"
  | "no_screen"
  | "screen_in_progress"
  | "screen_not_completed"
  | "withdrawn"
  | "no_score";

export interface CandidateInterviewSummary {
  eligibility: InterviewEligibility;
  eligibility_reason: string | null;
  can_invite: boolean;
  invite_block_reason: string | null;
  session_status: string | null;
  invite_url: string | null;
  score: number | null;
  recommendation: Recommendation | null;
  is_partial: boolean;
}

export interface InterviewRoundSummary {
  id: string | null;
  state: "none" | "draft" | "published";
}


import type { ApplicationIdentity } from './application.type';

export interface RankedCandidate extends ApplicationIdentity {
  rank: number;
  score_id: string | null;
  candidate_name: string | null;
  candidate_email: string | null;
  candidate_phone: string | null;
  candidate_current_job: string | null;
  candidate_current_company: string | null;
  experience_years: number | null;
  overall_score: number | null;
  must_have_passed?: boolean | null;
  category_scores: CategoryScore[];
  overall_summary: string;
  resume_url?: string | null;
  /** Lightweight round projections returned with the paginated results row. */
  voice: CandidateVoiceSummary;
  interview: CandidateInterviewSummary;
  has_unread_activity: boolean;
  unread_activity_count: number;
  latest_activity_at: string | null;
}

export type ApplicationActivityCategory =
  | "APPLICATION"
  | "PARSING"
  | "SCORING"
  | "VOICE_CALL"
  | "INTERVIEW";

export type ApplicationActivitySubtype =
  | "QUEUED"
  | "SCHEDULED"
  | "STARTED"
  | "COMPLETED"
  | "FAILED"
  | "NOTE_ADDED"
  | "STAGE_CHANGED";

export interface ApplicationActivity {
  id: number;
  category: ApplicationActivityCategory;
  subtype: ApplicationActivitySubtype;
  message: string;
  payload: Record<string, unknown>;
  actor_id: string | null;
  occurred_at: string;
  /** Present on the screening-wide feed; optional on candidate timelines. */
  is_unread?: boolean;
}

export type ScreeningActivityCategory =
  | "JOB"
  | "APPLICATIONS"
  | "PARSING"
  | "SCORING"
  | "VOICE"
  | "INTERVIEW"
  | "SOURCING";

export interface ScreeningActivity {
  id: number;
  scope: "SCREENING";
  category: ScreeningActivityCategory;
  subtype: string;
  message: string;
  batch_id: string | null;
  resume_id: null;
  candidate_name: null;
  actor_id: string | null;
  payload: Record<string, unknown>;
  occurred_at: string;
  /** Retained by the backend for response compatibility; always false. */
  is_unread: false;
}

export interface ApplicationActivityPage {
  items: ApplicationActivity[];
  next_cursor: number | null;
  has_more: boolean;
}

export interface ScreeningActivityPage {
  items: ScreeningActivity[];
  next_cursor: number | null;
  has_more: boolean;
}

export interface MarkActivityReadResponse {
  last_read_activity_id: number;
  read_at: string;
}



export interface PaginatedResults<T> {
  total_count: number;
  items: T[];
  next_cursor: string | null;
  has_more: boolean;
}

export interface ScreeningResultsPage extends PaginatedResults<RankedCandidate> {
  interview_round: InterviewRoundSummary | null;
}

export interface AdvancedSearchRequest {
  query?: string | null;
  name?: string | null;
  type: "Active" | "Archived";
  stages?: string[] | null;
  match?: Array<"strong" | "potential" | "risky" | "poor"> | null;
  overall_score?: { min?: number | null; max?: number | null } | null;
  experience?: { min?: number | null; max?: number | null } | null;
  activity_time?: {
    activity_type: "parsed" | "scored" | "voice" | "interview";
    time_min?: string | null;
    time_max?: string | null;
  } | null;
}

export interface SearchInterpretation {
  original_query: string | null;
  lexical_queries: string[];
  semantic_query: string | null;
  source_priorities: {
    resume: "high" | "medium" | "low";
    score: "high" | "medium" | "low";
    voice: "high" | "medium" | "low";
    interview: "high" | "medium" | "low";
  };
  inferred_filters: Record<string, unknown>;
  applied_filters: Record<string, unknown>;
  fallback_used: boolean;
}

export interface AdvancedSearchResultsPage extends ScreeningResultsPage {
  interpretation?: SearchInterpretation;
}





export type ScreeningActionStatus = {
    isProcessing: boolean;
    action: "download" | "archive" | "unarchive" | "delete" | "undelete" | "rescore" | "share" | "export" |null;
};


export type ScoredResumeMutliSelectAction = "rescore" | "share" | "export" | "call" | "change_stage" | "archive" | "unarchive" | "delete" | "undelete";


import {ResumeSections} from "./searchSchema";
export type ResumeSections = (typeof ResumeSections)[number];




export  type Note = {
  added_by: string;
  created_at: string;
  creator_id:string;
  note:string;
  stage?: string;
}
