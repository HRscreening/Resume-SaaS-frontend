import { useQuery } from "@tanstack/react-query";
import { listCallCandidates } from "@/lib/api";
import { voiceQueryKeys } from "@/lib/voiceQueryKeys";
import type { CallCandidate } from "@/types";

export function useVoiceCandidates(screeningId: string, enabled = true) {
  return useQuery({
    queryKey: voiceQueryKeys.candidates(screeningId),
    queryFn: async ({ signal }) => {
      const candidates: CallCandidate[] = [];
      let offset = 0;
      for (;;) {
        const page = await listCallCandidates(screeningId, offset, 100, signal);
        candidates.push(...page.candidates);
        if (!page.has_more) return candidates;
        if (page.next_offset == null || page.next_offset <= offset) {
          throw new Error("Could not load the next page of voice candidates.");
        }
        offset = page.next_offset;
      }
    },
    enabled: Boolean(screeningId) && enabled,
    staleTime: 15_000,
  });
}

export function useVoiceApplicationId(screeningId: string, resumeId: string, applicationId?: string | null) {
  const candidates = useVoiceCandidates(screeningId, Boolean(resumeId) && !applicationId);
  return {
    applicationId: applicationId || candidates.data?.find(candidate => candidate.resume_id === resumeId)?.application_id,
    isLoading: candidates.isLoading,
    isError: candidates.isError,
  };
}
