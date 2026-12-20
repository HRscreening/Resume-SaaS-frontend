import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  getApplicationCandidateActivity,
  getCandidateActivity,
  getScreeningActivity,
  markApplicationCandidateActivityRead,
  markCandidateActivityRead,
} from "@/modules/screening/apis/activity";
import {
  CandidateActivityQueryKeys,
  ApplicationQueryKeys,
  ScreeningResultsQueryKeys,
} from "@/modules/shared/queryKeys/screeningQueryKeys";
import type {
  ApplicationActivityPage,
  PaginatedResults,
  ScreeningResultsPage,
} from "@/modules/screening/types/screening.type";
import type { Application } from "@/modules/screening/types/application.type";

export function useScreeningActivityQuery(screeningId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: CandidateActivityQueryKeys.global(screeningId),
    queryFn: ({ pageParam }) =>
      getScreeningActivity(screeningId, pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.next_cursor ?? undefined : undefined,
    enabled,
  });
}

export function useCandidateActivityQuery(
  screeningId: string,
  resumeId: string | undefined,
  enabled: boolean,
  source: "screening" | "application" = "screening",
) {
  return useInfiniteQuery({
    queryKey: source === "application"
      ? CandidateActivityQueryKeys.applicationCandidate(screeningId, resumeId ?? "")
      : CandidateActivityQueryKeys.candidate(screeningId, resumeId ?? ""),
    queryFn: ({ pageParam }) =>
      source === "application"
        ? getApplicationCandidateActivity(screeningId, resumeId!, pageParam ?? undefined)
        : getCandidateActivity(screeningId, resumeId!, pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.next_cursor ?? undefined : undefined,
    enabled: enabled && !!resumeId,
  });
}

function useMarkApplicationCandidateActivityRead(screeningId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ resumeId, activityId }: { resumeId: string; activityId: number }) =>
      markApplicationCandidateActivityRead(screeningId, resumeId, activityId),
    onSuccess: (_, { resumeId, activityId }) => {
      queryClient.setQueryData<InfiniteData<ApplicationActivityPage>>(
        CandidateActivityQueryKeys.applicationCandidate(screeningId, resumeId),
        (old) => old ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id <= activityId ? { ...item, is_unread: false } : item,
            ),
          })),
        } : old,
      );

      queryClient.setQueriesData<InfiniteData<PaginatedResults<Application>, string | null>>(
        { queryKey: ApplicationQueryKeys.screening(screeningId) },
        (old) => old ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((application) =>
              application.resume_id === resumeId
                ? { ...application, has_unread_activity: false, unread_activity_count: 0 }
                : application,
            ),
          })),
        } : old,
      );
    },
  });
}

export function useMarkCandidateActivityRead(screeningId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ resumeId, activityId }: { resumeId: string; activityId: number }) =>
      markCandidateActivityRead(screeningId, resumeId, activityId),
    onSuccess: (_, { resumeId, activityId }) => {
      queryClient.setQueryData<InfiniteData<ApplicationActivityPage>>(
        CandidateActivityQueryKeys.candidate(screeningId, resumeId),
        (old) => old ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id <= activityId ? { ...item, is_unread: false } : item,
            ),
          })),
        } : old,
      );

      queryClient.setQueriesData<InfiniteData<ScreeningResultsPage, string>>(
        { queryKey: ScreeningResultsQueryKeys.screening(screeningId) },
        (old) => old ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((candidate) =>
              candidate.resume_id === resumeId
                ? { ...candidate, has_unread_activity: false, unread_activity_count: 0 }
                : candidate,
            ),
          })),
        } : old,
      );

      queryClient.setQueriesData<InfiniteData<PaginatedResults<Application>, string | null>>(
        { queryKey: ApplicationQueryKeys.screening(screeningId) },
        (old) => old ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((application) =>
              application.resume_id === resumeId
                ? { ...application, has_unread_activity: false, unread_activity_count: 0 }
                : application,
            ),
          })),
        } : old,
      );
    },
  });
}

export function useAutoReadCandidateActivity({
  screeningId,
  resumeId,
  open,
  hasUnreadActivity,
  source = "screening",
}: {
  screeningId: string;
  resumeId: string;
  open: boolean;
  hasUnreadActivity: boolean;
  source?: "screening" | "application";
}) {
  const activityQuery = useCandidateActivityQuery(screeningId, resumeId, open, source);
  const screeningReadMutation = useMarkCandidateActivityRead(screeningId);
  const applicationReadMutation = useMarkApplicationCandidateActivityRead(screeningId);
  const readMutation = source === "application"
    ? applicationReadMutation
    : screeningReadMutation;
  const markedThroughRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      markedThroughRef.current = null;
      return;
    }

    const newestActivityId = activityQuery.data?.pages[0]?.items[0]?.id;
    if (
      !hasUnreadActivity
      || newestActivityId === undefined
      || markedThroughRef.current === newestActivityId
      || readMutation.isPending
    ) {
      return;
    }

    markedThroughRef.current = newestActivityId;
    readMutation.mutate({ resumeId, activityId: newestActivityId });
  }, [
    activityQuery.data,
    hasUnreadActivity,
    open,
    readMutation,
    resumeId,
  ]);

  return activityQuery;
}
