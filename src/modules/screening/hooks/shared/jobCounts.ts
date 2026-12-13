import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getScreeningUsage } from "@/lib/api";
import type { Counter } from "@/types";
import {
  ApplicationQueryKeys,
  ScreeningResultsQueryKeys,
  ScreeningUsageQueryKeys,
} from "@/modules/shared/queryKeys/screeningQueryKeys";

/** Every resume is in exactly one of toScreen, screened, archived, processing, failed. */
export interface JobCounts {
  resumesTotal: number;
  /** On the Applications tab: read, not yet scored. */
  toScreen: number;
  /** On the Screening tab. */
  screened: number;
  archived: number;
  processing: number;
  failed: number;
  /** Candidates who finished a voice screen. */
  voiceDone: number;
  /** Calls queued, ringing or live. */
  voiceActive: number;
}

const KEYS: Record<keyof JobCounts, string> = {
  resumesTotal: "resumes_total",
  toScreen: "to_screen",
  screened: "screened",
  archived: "archived",
  processing: "processing",
  failed: "failed",
  voiceDone: "voice_done",
  voiceActive: "voice_active",
};

// While anything is moving, poll at this interval so the counts follow it.
const BUSY_REFRESH_MS = 5_000;

export function toJobCounts(counters: readonly Counter[] | undefined): JobCounts | null {
  if (!counters) return null;
  const byKey = new Map(counters.map((c) => [c.key, c.value]));
  return Object.fromEntries(
    Object.entries(KEYS).map(([field, key]) => [field, byKey.get(key) ?? 0]),
  ) as unknown as JobCounts;
}

export function isJobBusy(counts: JobCounts | null): boolean {
  return !!counts && (counts.processing > 0 || counts.voiceActive > 0);
}

/**
 * The job page's counts, kept current: they poll while resumes are processing
 * or a call is live, and refresh whenever either tab's list reloads, which is
 * what every upload, archive, delete and scoring run already triggers.
 */
export function useJobCounts(screeningId: string): JobCounts | null {
  const queryClient = useQueryClient();
  const usageKey = ScreeningUsageQueryKeys.screening(screeningId);

  const { data } = useQuery({
    queryKey: usageKey,
    queryFn: () => getScreeningUsage(screeningId),
    enabled: !!screeningId,
    select: toJobCounts,
    refetchInterval: (query) => (isJobBusy(toJobCounts(query.state.data)) ? BUSY_REFRESH_MS : false),
  });

  useEffect(() => {
    if (!screeningId) return;
    const listPrefixes = [
      ApplicationQueryKeys.screening(screeningId),
      ScreeningResultsQueryKeys.screening(screeningId),
    ];
    const isListKey = (key: readonly unknown[]) =>
      listPrefixes.some((prefix) => prefix.every((part, i) => key[i] === part));

    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success") return;
      if (!isListKey(event.query.queryKey)) return;
      void queryClient.invalidateQueries({ queryKey: usageKey, exact: true });
    });
    // usageKey is derived from screeningId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, screeningId]);

  return data ?? null;
}
