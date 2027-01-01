import type { QueryClient } from "@tanstack/react-query";
import { ScreeningResultsQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";

export const voiceQueryKeys = {
  candidates: (screeningId: string) => ["voice-candidates", screeningId] as const,
  candidate: (screeningId: string, applicationId: string) => ["voice-candidate", screeningId, applicationId] as const,
  calls: (screeningId: string) => ["voice-calls", screeningId] as const,
};

export function invalidateVoiceQueries(
  queryClient: QueryClient,
  screeningId: string,
  applicationIds?: readonly string[],
) {
  const details = applicationIds
    ? [...new Set(applicationIds)].map(id => voiceQueryKeys.candidate(screeningId, id))
    : [["voice-candidate", screeningId]];

  return Promise.all([
    ...details.map(queryKey => queryClient.invalidateQueries({ queryKey })),
    queryClient.invalidateQueries({ queryKey: voiceQueryKeys.candidates(screeningId) }),
    queryClient.invalidateQueries({ queryKey: voiceQueryKeys.calls(screeningId) }),
    queryClient.invalidateQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) }),
  ]);
}
