// What the interview round shows for one candidate, as a pure decision.
//
// One function for the candidate row and the First Round tab, so the two can
// never disagree. The ORDER of these cases is the behaviour:
//   1. A scored interview beats everything: showing "Invite" next to a
//      candidate who already sat the round is how a recruiter concludes it
//      never ran.
//   2. An open invite shows its link, from the server, so it survives a reload.
//   3. A candidate the screening round has not cleared says why.
//   4. Only then does the round's own setup decide: set it up, publish it,
//      or invite.
import type {
  CandidateInterviewSummary,
  InterviewEligibility,
  InterviewRoundSummary,
} from "@/modules/screening/types/screening.type";

export type InterviewCellState =
  | { kind: "loading" }
  | { kind: "scored"; score: number; isPartial: boolean }
  | { kind: "invited"; link: string; sessionStatus: string | null }
  | { kind: "not-eligible"; eligibility: InterviewEligibility; label: string; reason: string }
  | { kind: "blocked"; label: string; reason: string }
  | { kind: "read-only" }
  | { kind: "setup-round" }
  | { kind: "publish-round"; roundId: string }
  | { kind: "invite" };

export interface InterviewCellInput {
  loading: boolean;
  interview: CandidateInterviewSummary | undefined;
  roundState: InterviewRoundSummary["state"] | undefined;
  roundId: string | null;
  canWrite: boolean;
}

// Short enough for a table cell; the full reason goes in the tooltip and tab.
export const ELIGIBILITY_LABELS: Record<InterviewEligibility, string> = {
  eligible: "Ready",
  no_screen: "Screen first",
  screen_in_progress: "Screening…",
  screen_not_completed: "Not reached",
  withdrawn: "Withdrew",
  no_score: "No score",
};

function blockedLabel(status: string | null): string {
  switch (status?.toLowerCase()) {
    case "invited": return "Invited";
    case "in_progress":
    case "in_interview": return "Interviewing";
    case "processing":
    case "scoring":
    case "queued_for_scoring": return "Scoring";
    case "completed":
    case "scored": return "Complete";
    default: return "Unavailable";
  }
}

export function interviewCellState({
  loading, interview, roundState, roundId, canWrite,
}: InterviewCellInput): InterviewCellState {
  if (interview?.score != null) {
    return { kind: "scored", score: interview.score, isPartial: interview.is_partial };
  }
  if (loading || !interview || roundState === undefined) return { kind: "loading" };
  if (interview.invite_url) {
    return { kind: "invited", link: interview.invite_url, sessionStatus: interview.session_status };
  }
  if (interview.eligibility !== "eligible") {
    return {
      kind: "not-eligible",
      eligibility: interview.eligibility,
      label: ELIGIBILITY_LABELS[interview.eligibility],
      reason: interview.eligibility_reason ?? "This candidate is not eligible for the interview round.",
    };
  }
  if (roundState === "none" || !roundId) return canWrite ? { kind: "setup-round" } : { kind: "read-only" };
  if (roundState === "draft") return canWrite ? { kind: "publish-round", roundId } : { kind: "read-only" };
  if (!interview.can_invite) {
    return {
      kind: "blocked",
      label: blockedLabel(interview.session_status),
      reason: interview.invite_block_reason ?? "This candidate cannot be invited right now.",
    };
  }
  if (!canWrite) return { kind: "read-only" };
  return { kind: "invite" };
}

// Shared with CandidateVoiceCell's thresholds so the two rounds read the
// same way down a row. Duplicated rather than imported: they are separate
// scorers and either may re-band without dragging the other with it.
export function interviewScoreClass(score: number): string {
  if (score >= 75) return "bg-green-50 border-green-200 text-green-700";
  if (score >= 55) return "bg-yellow-50 border-yellow-200 text-yellow-700";
  return "bg-red-50 border-red-200 text-red-700";
}
