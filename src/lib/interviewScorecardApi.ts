// Recruiter-facing, candidate-scoped interview result calls. The candidate
// interview flow uses a separate token-only client.
import { request } from "@/lib/api";
import type { InterviewCandidateResultResponse } from "@/types";

export async function getInterviewCandidateResult(
  screeningId: string,
  resumeId: string,
): Promise<InterviewCandidateResultResponse> {
  return request<InterviewCandidateResultResponse>(
    `/api/v1/screenings/${screeningId}/interview/candidates/${encodeURIComponent(resumeId)}/result`,
  );
}

export type InterviewRecordingStatus = "none" | "processing" | "ready" | "failed";

export interface InterviewRecording {
  status: InterviewRecordingStatus;
  /** Signed, short-lived links, oldest first. More than one after a rejoin. */
  part_urls: string[];
}

export async function getInterviewRecording(
  screeningId: string,
  sessionId: string,
): Promise<InterviewRecording> {
  return request<InterviewRecording>(
    `/api/v1/screenings/${screeningId}/interview-sessions/${sessionId}/recording`,
  );
}
