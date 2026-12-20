import { useQuery, useMutation, useQueryClient, useInfiniteQuery, type QueryClient, type InfiniteData } from "@tanstack/react-query";
import { getScoredResumes } from "@/modules/screening/apis/screenings.api"
import type { CandidateQueryState, Screening, RankedCandidate } from "@/modules/screening/types/screening.type";
import { ApplicationQueryKeys, ScreeningResultsQueryKeys, ScreeningQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys"
import { getScreeningById } from "@/modules/screening/apis/screenings.api"
import type { ScreeningsSearchParams, ScreeningSearchParams as ScoredResumeSearchFilterSchema } from "@/modules/screening/types/searchSchema";
import type { ScreeningResultsPage } from "@/modules/screening/types/screening.type";
import { ApiError } from "@/lib/api";



export function useScreeningQuery(screeningId: string,
  options?: {
    enabled?: boolean;
  }

) {
  return useQuery({
    queryKey: ScreeningQueryKeys.getScreening(screeningId),
    queryFn: () => getScreeningById(screeningId),
    enabled: options?.enabled,
    // refetchInterval: (query) => {
    //     const s = query.state.data;
    //     if (!s || ["completed", "failed", "draft"].includes(s.status)) return false;
    //     return 5000;
    // },
  })
}



export function useScreeningResultsQuery(
  screeningId: string,
  params: ScoredResumeSearchFilterSchema,
  limit?: number,
  enabled = true
) {
  return useInfiniteQuery({
    queryKey: ScreeningResultsQueryKeys.getScreenings(
      screeningId,
      params
    ),

    queryFn: ({ pageParam, signal }) =>

      getScoredResumes(screeningId, params, pageParam, limit, signal),

    initialPageParam: "",

    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.next_cursor : undefined,

    enabled,
    staleTime: 10 * 60 * 1000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [400, 401, 403, 422].includes(error.status)) {
        return false;
      }
      return failureCount < 1;
    },
  });
}


// ---------------------------- Scored Resune Archive/Unarchive/ Delete Mutations ----------------------------
function removeScreeningFromListCache(
  queryClient: QueryClient,
  params: ScoredResumeSearchFilterSchema,
  screeningId: string,
  resumeId: string
) {
  queryClient.setQueryData<InfiniteData<ScreeningResultsPage, string>>(
    ScreeningResultsQueryKeys.getScreenings(screeningId, params),
    (oldData) => {
      if (!oldData) return oldData;

      return {
        ...oldData,
        pages: oldData.pages.map((page) => ({
          ...page,
          items: page.items.filter(
            (resume) => resume.application_id !== resumeId
          ),
        })),
      };
    }
  );
}

import { ScreeningActionStatus, ScoredResumeMutliSelectAction } from "@/modules/screening/types/screening.type"
export function useScoredResumeUtility(
  mutationFn: ({ screeningId, resumeId }: { screeningId: string, resumeId: string }) => Promise<unknown>,
  params: ScoredResumeSearchFilterSchema,
  action: ScreeningActionStatus["action"]
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    mutationKey: ["screening", action],

    onSuccess: (_, { screeningId, resumeId }) => {
      removeScreeningFromListCache(
        queryClient,
        params,
        screeningId,
        resumeId
      );

      queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
      queryClient.resetQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
    },
  });
}


import { toast } from "sonner"
import { screeningErrorMessage } from "@/modules/screening/utils/batchLimit"

type BaseMultiResumeVariables = {
  screeningId: string;
  resumeIds: string[];
};

export type MultiMutationOptions = {
  successMessage?: string;
  errorMessage?: string;
  refresh?: boolean;
};

export function useMultiScoredResumeUtility<
  TVariables extends BaseMultiResumeVariables = BaseMultiResumeVariables,
  TData = unknown,
>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: MultiMutationOptions,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: (_, { screeningId }) => {
      if (options?.refresh !== false) {
        queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
        queryClient.resetQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
      }

      if (options?.successMessage) {
        toast.success(options.successMessage)
      }
    },

    // A refusal (4xx) carries a reason written for the user, so it is shown
    // in place of the generic line. This used to fire a success toast.
    onError: (error) => {
      if (options?.errorMessage) {
        toast.error(screeningErrorMessage(error, options.errorMessage))
      }
    }


  });


}







// ---------------------------- Update Cache rather than refetching ----------------------------

/**
 * Helpers to update the cache after a mutation, rather than refetching the entire list of screenings.
 * 
 */
function removeScreeningFromCache(
  queryClient: QueryClient,
  params: ScreeningsSearchParams,
  screeningId: string
) {
  queryClient.setQueryData<Screening[]>(
    ScreeningQueryKeys.screenings(params),
    (oldData) => {
      if (!oldData) return oldData;

      return oldData.filter(
        (screening) => screening.id !== screeningId
      );
    }
  );
}

export function useScreeningMutation(
  mutationFn: (screeningId: string) => Promise<unknown>,
  params: ScreeningsSearchParams
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,

    onSuccess: (_, screeningId) => {
      removeScreeningFromCache(
        queryClient,
        params,
        screeningId
      );

      queryClient.invalidateQueries({
        queryKey: ScreeningQueryKeys.all,
      });
    },
  });
}
