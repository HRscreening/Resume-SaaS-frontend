import { ApiError } from '@/lib/api';
import { useQuery, useMutation, useQueryClient, useInfiniteQuery, type QueryClient, type InfiniteData } from "@tanstack/react-query";
import { ScreeningResultsQueryKeys, ApplicationQueryKeys, ResumeParsingQueryKeys, ResumeScoringQueryKeys, ScreeningUsageQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { addActiveBatch, recheckActiveBatches } from "@/modules/screening/hooks/shared/batchLifecycle";
import { getApplications } from "@/modules/screening/apis/getApplications";
import { addApplications } from "@/modules/screening/apis/addApplications";
import { type GetActiveBatchesResponse } from "@/modules/screening/apis/activeBatches";
import type { ApplicationsSearchParams } from "@/modules/screening/types/searchSchema";
import type { Application } from "@/modules/screening/types/application.type";
import type { PaginatedResults } from "@/modules/screening/types/screening.type";

export function useApplicationsInfiniteQuery({
    screening_id,
    params,
    limit = 30,
}: {
    screening_id: string;
    params: ApplicationsSearchParams;
    limit?: number;
}) {
    return useInfiniteQuery({
        queryKey: ApplicationQueryKeys.getApplications(
            screening_id,
            params
        ),
        initialPageParam: null as string | null,

        queryFn: ({ pageParam, signal }) =>
            getApplications({
                screening_id,
                params,
                cursor: pageParam,
                limit: limit,
                signal,
            }),

        getNextPageParam: (lastPage) =>
            lastPage.has_more ? lastPage.next_cursor : undefined,

        // Applications arrive on their own: a resume joins this list the moment
        // the parse worker finishes it, with nothing in the UI to trigger a
        // refetch. This was 6 hours, which froze the list at whatever had
        // finished parsing when the page loaded. In production a job holding 44
        // resumes rendered 3, because only 3 had parsed at load and the other 26
        // landed a minute later. The header counts come from other queries with
        // shorter stale times, so they moved on and disagreed with the list.
        //
        // ResumeParsingProgress invalidates this key when a batch completes, but
        // only while it is mounted; parsing that finishes with no batch on screen
        // reaches the list solely through this timeout. 30s matches the per-job
        // usage counters on the same screen (screening.tsx).
        staleTime: 30_000,
        retry: (failureCount, error) => !(error instanceof ApiError && [400, 401, 403, 422].includes(error.status)) && failureCount < 1,
    });
}

export function useAddApplicationsMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addApplications,

        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({
                queryKey: ApplicationQueryKeys.screening(
                    variables.screening_id
                ),
            });

            // New resumes were added, so resumes_processed changed for this job.
            queryClient.invalidateQueries({
                queryKey: ScreeningUsageQueryKeys.screening(
                    variables.screening_id
                ),
            });

            if (data?.batch_id) {
                if (data.data?.length) {
                    queryClient.setQueryData(
                        ResumeParsingQueryKeys.getActiveParsings(variables.screening_id, data.batch_id),
                        { total: data.data.length, resumes: data.data },
                    );
                }
                addActiveBatch(queryClient, variables.screening_id, "parsing", data.batch_id);
            }
            recheckActiveBatches(queryClient, variables.screening_id);
        },

        gcTime: 6 * 60 * 60 * 1000,
    });
}










// ---------------------------- Application Resune Archive/Unarchive/ Delete Mutations ----------------------------
function removeApplicationFromListCache(
    queryClient: QueryClient,
    params: ApplicationsSearchParams,
    screeningId: string,
    resumeId: string
) {
    queryClient.setQueryData<InfiniteData<PaginatedResults<Application>, string>>(
        ApplicationQueryKeys.getApplications(screeningId, params),
        (oldData) => {
            if (!oldData) return oldData;

            return {
                ...oldData,
                pages: oldData.pages.map((page) => ({
                    ...page,
                   items: page.items.filter(
                        (application) => application.id !== resumeId
                    ),
                })),
            };
        }
)}


import type { ApplicationActionStatus } from "@/modules/screening/types/application.type";
export function useApplicationUtility(
    mutationFn: ({ screeningId, resumeId }: { screeningId: string, resumeId: string }) => Promise<unknown>,
    params: ApplicationsSearchParams,
    action:ApplicationActionStatus["action"]
) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        mutationKey: ["application", action],

        onSuccess: (_, { screeningId, resumeId }) => {
            removeApplicationFromListCache(
                queryClient,
                params,
                screeningId,
                resumeId
            );

            queryClient.resetQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
            queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
        },
    });
}





type BaseMultiResumeVariables = {
  screeningId: string;
  resumeIds: string[];
};

export type MultiMutationOptions = {
  successMessage?: string;
  errorMessage?: string;
  refresh?: boolean;
};


import { toast } from "sonner"
import { screeningErrorMessage } from "@/modules/screening/utils/batchLimit"

export function useMultiApplicationResumeUtility<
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
        queryClient.resetQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
        queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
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
