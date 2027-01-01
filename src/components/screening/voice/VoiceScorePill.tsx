import { useVoiceApplicationId, useVoiceCandidates } from "@/hooks/useVoiceCandidates";

interface VoiceScorePillProps {
  screeningId: string;
  applicationId?: string | null;
  resumeId?: string;
}

function pillStyle(score: number): string {
  if (score >= 75) return "bg-green-50 border-green-200 text-green-700";
  if (score >= 55) return "bg-yellow-50 border-yellow-200 text-yellow-700";
  return "bg-red-50 border-red-200 text-red-700";
}

/**
 * Compact voice-interview result beside the resume score in the candidate
 * view (PRD: "Call Scorecard beside the resume Score"). Shows the latest
 * scored call for this candidate; renders nothing when no call exists.
 */
export function VoiceScorePill({ screeningId, applicationId, resumeId }: VoiceScorePillProps) {
  const { applicationId: resolvedId } = useVoiceApplicationId(screeningId, resumeId ?? "", applicationId);
  const { data } = useVoiceCandidates(screeningId, Boolean(resolvedId));

  const candidate = data?.find(
    (item) => item.application_id === resolvedId && item.voice_score != null,
  );
  if (!candidate || candidate.voice_score == null) return null;

  return (
    <span
      title={`Voice interview: ${candidate.voice_score.toFixed(1)}`}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-semibold shrink-0 ${pillStyle(candidate.voice_score)}`}
    >
      <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 1.5a2 2 0 0 1 2 2v3a2 2 0 1 1-4 0v-3a2 2 0 0 1 2-2z" />
        <path d="M3 6.5a4 4 0 0 0 8 0M7 10.5v2" />
      </svg>
      {Math.round(candidate.voice_score)} · Voice
    </span>
  );
}
