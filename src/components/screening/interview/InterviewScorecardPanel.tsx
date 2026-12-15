import { useState } from "react";
import { SendHorizontal as MailSend } from "lucide-react";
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
  candidateEmail?: string | null;
  readOnly?: boolean;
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
export function InterviewScorecardPanel({ screeningId, resumeId, candidateEmail, readOnly = false }: InterviewScorecardPanelProps) {
  const { canWrite: accountCanWrite } = useAccount();
  const canWrite = accountCanWrite && !readOnly;
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [editingEmail, setEditingEmail] = useState(false);
  const { data, isLoading, error } = useInterviewCandidateResult(screeningId, resumeId);
  const invite = useInterviewInvite(screeningId, resumeId, data?.candidate.candidate_name);
  const scorecard = data?.scorecard;
  const emailValue = emailDraft ?? candidateEmail ?? "";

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
  if (readOnly && !scorecard) {
    return (
      <div className="py-10 text-center text-sm text-[#737373]">
        No interview scorecard is available for this resume.
      </div>
    );
  }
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
    if (view.kind === "invite" || view.kind === "invited") {
      const isResend = view.kind === "invited";
      return (
        <div className="space-y-4 pb-8">
          {isResend && (
            <InterviewRoundAction
              view={view}
              screeningId={screeningId}
              variant="full"
              onInvite={() => undefined}
              inviting={false}
            />
          )}
          <div className="rounded-xl border border-[#E8E5DF] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F0F0F]">
              <MailSend size={16} />
              {isResend ? "Send invitation again" : "Invite candidate to First Round"}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#737373]">
              {isResend
                ? "Review or update the email address before resending the interview invitation."
                : "Review the email address before sending the interview invitation."}
            </p>

            <div className="mt-4 space-y-3">
              {editingEmail ? (
                <div className="flex flex-col gap-1">
                  <label htmlFor={`interview-email-${resumeId}`} className="text-[11px] font-medium text-[#737373]">
                    Email address
                  </label>
                  <input
                    id={`interview-email-${resumeId}`}
                    type="email"
                    value={emailValue}
                    onChange={(event) => setEmailDraft(event.target.value)}
                    placeholder="candidate@example.com"
                    autoFocus
                    className="h-8 w-full max-w-[320px] rounded-lg border border-[#D4D4D4] px-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-[#737373]">
                  <span>{emailValue || "No email on file"}</span>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => setEditingEmail(true)}
                      className="text-[11px] font-medium text-[#0F0F0F] underline underline-offset-2 hover:text-[#C85A17]"
                    >
                      {emailValue ? "edit" : "add email address"}
                    </button>
                  )}
                </div>
              )}

              {canWrite && (
                <button
                  type="button"
                  onClick={() => invite.mutate({
                    emailOverride: emailDraft?.trim() || undefined,
                    resend: isResend,
                  })}
                  disabled={invite.isPending || !emailValue.trim()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#0F0F0F] bg-[#0F0F0F] px-3 text-xs font-medium text-white transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MailSend size={13} />
                  {invite.isPending
                    ? (isResend ? "Resending invite..." : "Sending invite...")
                    : (isResend ? "Resend invite" : "Send invite")}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="pb-8">
        <InterviewRoundAction
          view={view}
          screeningId={screeningId}
          variant="full"
          onInvite={() => invite.mutate({ emailOverride: emailDraft?.trim() || undefined })}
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
