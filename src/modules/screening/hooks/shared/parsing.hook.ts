import { queryOptions, skipToken, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getActiveParsingBatches } from "@/modules/screening/apis/getActiveParsings";
import type { AddApplicationsResponse } from "@/modules/screening/apis/addApplications";
import { ResumeParsingQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { mergeParsingRows, type ParsingProgress } from "@/modules/screening/utils/parsingProgress";

function trackBatches(client: QueryClient, screeningId: string, batchIds: string[]) {
    const liveIds = batchIds.filter(id =>
        !client.getQueryData<ParsingProgress>(ResumeParsingQueryKeys.batch(screeningId, id))?.complete,
    );
    if (!liveIds.length) return;
    client.setQueryData<string[]>(ResumeParsingQueryKeys.batches(screeningId),
        old => [...new Set([...(old ?? []), ...liveIds])],
    );
}

export function activeParsingOptions(client: QueryClient, screeningId: string) {
    return queryOptions({
        queryKey: ResumeParsingQueryKeys.active(screeningId),
        queryFn: async ({ signal }) => {
            const { parsing_batch_ids } = await getActiveParsingBatches(screeningId, signal);
            trackBatches(client, screeningId, parsing_batch_ids);
            return parsing_batch_ids;
        },
        refetchInterval: query => query.state.data?.length ? 3000 : false,
    });
}

export function useActiveParsingBatches(screeningId: string) {
    return useQuery(activeParsingOptions(useQueryClient(), screeningId));
}

export function rememberIntake(client: QueryClient, screeningId: string, intake: AddApplicationsResponse) {
    const batchIds = new Set<string>();
    if (intake.batch_id) batchIds.add(intake.batch_id);

    for (const { batch_id } of intake.ingestions) {
        if (batch_id) batchIds.add(batch_id);
    }

    for (const batchId of [...batchIds, null]) {
        const rows = intake.ingestions.filter(row => row.batch_id === batchId).map(row => ({
            id: row.id,
            filename: row.filename,
            phase: batchId === null ? "submitted" : row.status,
        }));
        if (!rows.length) continue;

        const key = batchId === null
            ? ResumeParsingQueryKeys.submitted(screeningId)
            : ResumeParsingQueryKeys.batch(screeningId, batchId);
        client.setQueryData<ParsingProgress>(key, old => ({
            ...old,
            rows: mergeParsingRows(old?.rows ?? [], rows),
        }));
    }

    trackBatches(client, screeningId, [...batchIds]);
}

export function useParsingProgress(screeningId: string, batchId: string | null) {
    const queryKey = batchId === null
        ? ResumeParsingQueryKeys.submitted(screeningId)
        : ResumeParsingQueryKeys.batch(screeningId, batchId);
    return useQuery<ParsingProgress>({ queryKey, queryFn: skipToken });
}
