import { CollapsibleSection } from "@/components/screening/voice/scorecard/CollapsibleSection";
import { InterviewScorecardHeader } from "./scorecard/InterviewScorecardHeader";
import { InterviewAssessmentSection } from "./scorecard/InterviewAssessmentSection";
import { InterviewBreakdownSection } from "./scorecard/InterviewBreakdownSection";
import { InterviewQuestionDetail } from "./scorecard/InterviewQuestionDetail";
import { InterviewRecordingSection } from "./scorecard/InterviewRecordingSection";
import { useAccount } from "@/hooks/useAccount";
import { useInterviewCandidateResult, useInterviewInvite } from "@/modules/screening/hooks/interview/useInterviewRound";
import { interviewCellState } from "@/modules/screening/components/interview/interviewCellState";
import { InterviewRoundAction } from "@/modules/screening/components/interview/InterviewRoundAction";

interface InterviewScorecardPanelProps {
  screeningId: string;
  resumeId: string;
}

/**
 * The interview round's result as CONTENT, with no chrome of its own, so
 * the same body can sit in a modal drawer (InterviewScorecardDrawer) or as
 * a tab inside the candidate sheet. It was originally written only as a
 * drawer, which is why a recruiter looking at the candidate sheet saw the
 * voice round's result and no sign the interview round had ever run.
 *
 * Section order deliberately matches the voice scorecard: a recruiter who
 * knows that surface should not have to learn a second one for the same job.
 *
 * The full result is fetched only for this candidate. The table gets its
 * lightweight score/status projection from the paginated /results response.
 */
export function InterviewScorecardPanel({ screeningId, resumeId }: InterviewScorecardPanelProps) {
  const { canWrite } = useAccount();
  const { data, isLoading, error } = useInterviewCandidateResult(screeningId, resumeId);
  const invite = useInterviewInvite(screeningId, resumeId, data?.candidate.candidate_name);
  const scorecard = data?.scorecard;

  // A screening belonging to another account 404s here exactly like every
  // other screening-scoped endpoint (ApiError carries that status), and a
  // network failure is just as unrecoverable from this view. Neither has a
  // candidate-specific message worth showing: both read as "could not load".
  if (isLoading) {
    return <div className="py-10 text-center text-sm text-[#737373]">Loading…</div>;
  }
  if (error != null) {
    return (
      <div className="py-10 text-center text-sm text-[#737373]">
        Could not load the interview results.
      </div>
    );
  }
  if (!data) return null;
  if (!scorecard) {
    const candidate = data.candidate;
    const view = interviewCellState({
      loading: false,
      interview: {
        eligibility: candidate.eligibility,
        eligibility_reason: candidate.reason,
        can_invite: candidate.can_invite,
        invite_block_reason: candidate.invite_block_reason,
        session_status: candidate.session_status,
        invite_url: candidate.invite_url,
        score: null,
        recommendation: null,
        is_partial: false,
      },
      roundState: data.round_state,
      roundId: data.round_id,
      canWrite,
    });
    return (
      <div className="py-8">
        <InterviewRoundAction
          view={view}
          screeningId={screeningId}
          variant="full"
          onInvite={() => invite.mutate()}
          inviting={invite.isPending}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <InterviewScorecardHeader
        candidateName={scorecard.candidate_name}
        score={scorecard.overall_score}
        recommendation={scorecard.recommendation}
        isPartial={scorecard.is_partial}
        completedAt={scorecard.completed_at}
        latency={scorecard.latency}
      />

      <InterviewAssessmentSection scorecard={scorecard} />

      <CollapsibleSection title="Score breakdown" defaultOpen count={scorecard.breakdown.length}>
        <div className="pt-1">
          <InterviewBreakdownSection items={scorecard.breakdown} />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Per-question detail"
        defaultOpen
        count={Object.keys(scorecard.per_question ?? {}).length}
      >
        <div className="pt-1">
          <InterviewQuestionDetail scorecard={scorecard} />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Recording">
        <div className="pt-1">
          <InterviewRecordingSection
            screeningId={screeningId}
            sessionId={scorecard.interview_session_id}
          />
        </div>
      </CollapsibleSection>
    </div>
  );
}
