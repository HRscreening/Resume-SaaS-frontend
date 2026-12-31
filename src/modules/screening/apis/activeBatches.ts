import { request } from "@/lib/api";

export type GetActiveBatchesResponse = {
    parsing_batch_ids: string[];
    scoring_batch_ids: string[];
}

export function getActiveBatches(screeningId: string) {
    return request<GetActiveBatchesResponse>(`/api/v1/screenings/${screeningId}/get-active-batches`);
}
