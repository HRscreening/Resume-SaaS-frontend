import type { InterviewRoundSummary, RankedCandidate } from "@/modules/screening/types/screening.type";
import { interviewCellState } from "./interviewCellState";
import { InterviewRoundAction } from "./InterviewRoundAction";
import { MailPlus as MailSend } from "lucide-react";

interface InterviewInviteCellProps {
  candidate: RankedCandidate;
  screeningId: string;
  round: InterviewRoundSummary;
  canWrite: boolean;
  onOpen: (resumeId: string) => void;
}

// The interview round, in the candidate's row beside their screening result.
// Everything shown here comes from the server's per-candidate status, the same
// source the First Round tab uses, so the two always agree.
export function InterviewInviteCell({ candidate, screeningId, round, canWrite, onOpen }: InterviewInviteCellProps) {
  const view = interviewCellState({
    loading: false,
    interview: candidate.interview,
    roundState: round.state,
    roundId: round.id,
    canWrite,
  });

  if (view.kind === "invited") {
    return (
      <InterviewRoundAction
        view={view}
        screeningId={screeningId}
        variant="compact"
        onInvite={() => onOpen(candidate.application_id)}
        inviting={false}
      />
    );
  }

  if (view.kind !== "scored") {
    return (
      <button
        type="button"
        title="Open first round"
        aria-label={`Open first round for ${candidate.candidate_name ?? candidate.filename}`}
        onClick={() => onOpen(candidate.application_id)}
        className="inline-flex items-center justify-center text-[#0F0F0F] transition-colors hover:text-[#C85A17]"
      >
        <MailSend size={16} />
      </button>
    );
  }

  return (
    <button
      type="button"
      title="Open first round"
      aria-label={`Open first round for ${candidate.candidate_name ?? candidate.filename}`}
      onClick={() => onOpen(candidate.application_id)}
    >
      <InterviewRoundAction
        view={view}
        screeningId={screeningId}
        variant="compact"
        onInvite={() => onOpen(candidate.application_id)}
        inviting={false}
      />
    </button>
  );
}
