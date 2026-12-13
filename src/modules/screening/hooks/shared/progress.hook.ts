import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResumeParsingQueryKeys, ResumeScoringQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";

import { getActiveParsings, type GetParsingResponseType } from "@/modules/screening/apis/getActiveParsings";
import { getActiveScorings, type GetScoringResponseType } from "@/modules/screening/apis/getActiveScorings";
import { BATCH_PROGRESS_POLL_MS, mergeProgress, type MergedProgress } from "@/modules/screening/hooks/shared/batchLifecycle";
import type { ResumeParsingBodyType, ResumeScoringBodyType } from "@/modules/screening/types/progress.type";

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
const PARSING_PAGE = 50;
const SCORING_PAGE = 100;

export function useActiveParsingQuery({ screening_id, batch_id }: Params) {
    const queryClient = useQueryClient();
    const key = ResumeParsingQueryKeys.getActiveParsings(screening_id, batch_id);
    return useQuery<MergedProgress<ResumeParsingBodyType>>({
        queryKey: key,
        queryFn: async () => {
            const server: GetParsingResponseType = await getActiveParsings({ screening_id, batch_id, limit: PARSING_PAGE });
            const prev = queryClient.getQueryData<MergedProgress<ResumeParsingBodyType>>(key);
            return mergeProgress(prev, server, server.resumes.length >= PARSING_PAGE);
        },
        ...LIVE,
    });
}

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
