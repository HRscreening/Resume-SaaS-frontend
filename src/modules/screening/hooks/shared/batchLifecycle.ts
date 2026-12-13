import type { QueryClient } from "@tanstack/react-query";
import {
    ActiveBatchesQueryKeys,
    ApplicationQueryKeys,
    ResumeParsingQueryKeys,
    ResumeScoringQueryKeys,
    ScreeningQueryKeys,
    ScreeningResultsQueryKeys,
    ScreeningUsageQueryKeys,
} from "@/modules/shared/queryKeys/screeningQueryKeys";
import type { GetActiveBatchesResponse } from "@/modules/screening/apis/activeBatches";

/**
 * The server's list of active batches is the source of truth for whether a
 * parsing or scoring job is still running. Live events only speed things up:
 * they are fire-and-forget and lost whenever no panel is listening (for
 * example, the user is on the other tab), so finishing a job must never
 * depend on one arriving.
 */

/** Poll this often while any batch is running; stop once none is. */
export const ACTIVE_BATCH_POLL_MS = 3_000;
export const BATCH_PROGRESS_POLL_MS = 4_000;

type BatchIds = Pick<GetActiveBatchesResponse, "parsing_batch_ids" | "scoring_batch_ids">;

export interface FinishedBatches {
    parsing: string[];
    scoring: string[];
}

export function finishedBatchIds(prev: BatchIds | undefined, next: BatchIds): FinishedBatches {
    if (!prev) return { parsing: [], scoring: [] };
    const gone = (before: string[] = [], after: string[] = []) => before.filter(id => !after.includes(id));
    return {
        parsing: gone(prev.parsing_batch_ids, next.parsing_batch_ids),
        scoring: gone(prev.scoring_batch_ids, next.scoring_batch_ids),
    };
}

export function hasActiveBatches(data: BatchIds | undefined): boolean {
    return (data?.parsing_batch_ids?.length ?? 0) > 0 || (data?.scoring_batch_ids?.length ?? 0) > 0;
}

interface ProgressRow {
    id: string;
    status: string;
}

interface ProgressData<R extends ProgressRow> {
    resumes: R[];
    total: number;
}

export type MergedProgress<R extends ProgressRow> = ProgressData<R> & { inFlight: number };

const TERMINAL = new Set(["success", "scored", "parsed", "error", "failed"]);

/**
 * The progress endpoints return only resumes still in flight. Merge that with
 * what the panel already showed, so a finished resume stays in the list as
 * done instead of vanishing and resetting the progress bar. When the server
 * filled its whole page (`pageFull`), a missing resume may just be past the
 * page limit, so it is left as it was rather than marked done.
 */
export function mergeProgress<R extends ProgressRow>(
    prev: ProgressData<R> | undefined,
    server: ProgressData<R>,
    pageFull = false,
): MergedProgress<R> {
    const inFlight = pageFull ? Math.max(server.resumes.length, 1) : server.resumes.length;
    if (!prev?.resumes?.length) return { ...server, inFlight };

    const live = new Map(server.resumes.map(r => [r.id, r]));
    const kept = prev.resumes.map(r => {
        const fresh = live.get(r.id);
        if (fresh) return fresh;
        if (pageFull) return r;
        return TERMINAL.has(r.status.toLowerCase()) ? r : { ...r, status: "success" };
    });
    const known = new Set(prev.resumes.map(r => r.id));
    const added = server.resumes.filter(r => !known.has(r.id));
    const resumes = [...kept, ...added];
    return { resumes, total: Math.max(prev.total, resumes.length), inFlight };
}

/**
 * Refresh everything a finished batch changes, and drop its progress cache so
 * a stale panel can never come back.
 */
export function settleFinishedBatches(
    queryClient: QueryClient,
    screeningId: string,
    finished: FinishedBatches,
): void {
    if (!finished.parsing.length && !finished.scoring.length) return;

    for (const batchId of finished.parsing) {
        queryClient.removeQueries({ queryKey: ResumeParsingQueryKeys.batch(screeningId, batchId), exact: true });
    }
    for (const batchId of finished.scoring) {
        queryClient.removeQueries({ queryKey: ResumeScoringQueryKeys.batch(screeningId, batchId), exact: true });
    }

    queryClient.invalidateQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
    queryClient.invalidateQueries({ queryKey: ScreeningUsageQueryKeys.screening(screeningId) });
    queryClient.invalidateQueries({ queryKey: ScreeningQueryKeys.all });
    if (finished.scoring.length) {
        queryClient.invalidateQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
        queryClient.invalidateQueries({ queryKey: ["usage"] });
    }
}

/** Ask the server again; settling happens in the active-batches query itself. */
export function recheckActiveBatches(queryClient: QueryClient, screeningId: string): void {
    queryClient.invalidateQueries({ queryKey: ActiveBatchesQueryKeys.screening(screeningId), exact: true });
}

/** Show a batch the moment it starts, even before the first poll returns. */
export function addActiveBatch(
    queryClient: QueryClient,
    screeningId: string,
    kind: "parsing" | "scoring",
    batchId: string,
): void {
    const field = kind === "parsing" ? "parsing_batch_ids" : "scoring_batch_ids";
    queryClient.setQueryData(
        ActiveBatchesQueryKeys.screening(screeningId),
        (old: GetActiveBatchesResponse | undefined) => {
            const base = old ?? { parsing_batch_ids: [], scoring_batch_ids: [] };
            const ids = base[field] ?? [];
            return ids.includes(batchId) ? base : { ...base, [field]: [...ids, batchId] };
        },
    );
}
