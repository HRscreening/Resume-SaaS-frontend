import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResumeScoringQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";

import { getActiveScorings, type GetScoringResponseType } from "@/modules/screening/apis/getActiveScorings";
import { BATCH_PROGRESS_POLL_MS, mergeProgress, type MergedProgress } from "@/modules/screening/hooks/shared/batchLifecycle";
import type { ResumeScoringBodyType } from "@/modules/screening/types/progress.type";

type Params = {
    screening_id: string;
    batch_id: string;
};

// Progress is live data: always refetch, poll while the panel is shown (live
// events are only a fast path), and forget it shortly after the panel goes.
const LIVE = {
    staleTime: 0,
    gcTime: 60 * 1000,
    refetchInterval: BATCH_PROGRESS_POLL_MS,
    refetchIntervalInBackground: false,
} as const;

// Page sizes asked of the progress endpoints; a full page may hide more.
const SCORING_PAGE = 100;

export function useActiveScoringQuery({ screening_id, batch_id }: Params) {
    const queryClient = useQueryClient();
    const key = ResumeScoringQueryKeys.getActiveScorings(screening_id, batch_id);
    return useQuery<MergedProgress<ResumeScoringBodyType>>({
        queryKey: key,
        queryFn: async () => {
            const server: GetScoringResponseType = await getActiveScorings({ screening_id, batch_id, limit: SCORING_PAGE });
            const prev = queryClient.getQueryData<MergedProgress<ResumeScoringBodyType>>(key);
            return mergeProgress(prev, server, server.resumes.length >= SCORING_PAGE);
        },
        ...LIVE,
    });
}
