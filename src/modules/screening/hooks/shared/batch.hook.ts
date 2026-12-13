import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ActiveBatchesQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { getActiveBatches, type GetActiveBatchesResponse } from "@/modules/screening/apis/activeBatches";
import {
    ACTIVE_BATCH_POLL_MS,
    finishedBatchIds,
    hasActiveBatches,
    settleFinishedBatches,
} from "@/modules/screening/hooks/shared/batchLifecycle";

/**
 * Which parsing and scoring batches are running for a job. Polls quickly
 * while any is, and stops when none is. Every fetch compares against the
 * previous answer: a batch that disappeared has finished, so the lists and
 * counts it changed are refreshed and its progress cache is dropped, whether
 * or not its live "complete" event ever reached the browser.
 */
export function useGetBatchesQuery(screening_id: string) {
    const queryClient = useQueryClient();
    const key = ActiveBatchesQueryKeys.screening(screening_id);

    return useQuery({
        queryKey: key,
        queryFn: async () => {
            const prev = queryClient.getQueryData<GetActiveBatchesResponse>(key);
            const next = await getActiveBatches(screening_id);
            settleFinishedBatches(queryClient, screening_id, finishedBatchIds(prev, next));
            return next;
        },
        staleTime: 0,
        refetchInterval: ({ state }) => (hasActiveBatches(state.data) ? ACTIVE_BATCH_POLL_MS : false),
        refetchIntervalInBackground: false,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
    });
}
