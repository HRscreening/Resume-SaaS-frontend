import { request } from "@/lib/api";
import type { ParsingIngestion } from "@/modules/screening/types/progress.type";

export function getActiveParsingBatches(screeningId: string, signal?: AbortSignal) {
    return request<{ parsing_batch_ids: string[] }>(
        `/api/v1/application/${screeningId}/get-active-parsing-batches`, { signal },
    );
}

export function getActiveParsings(screeningId: string, batchId: string, signal?: AbortSignal) {
    return request<{ resumes: ParsingIngestion[]; total: number }>(
        `/api/v1/application/${screeningId}/get-applications-waiting-for-parsing/${batchId}?limit=75`, { signal },
    );
}
