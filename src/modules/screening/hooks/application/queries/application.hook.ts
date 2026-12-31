import { ApiError } from '@/lib/api';
import { useQuery, useMutation, useQueryClient, useInfiniteQuery, type QueryClient, type InfiniteData } from "@tanstack/react-query";
import { ScreeningResultsQueryKeys, ApplicationQueryKeys, ResumeParsingQueryKeys, ScreeningUsageQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { activeParsingOptions, rememberIntake } from "@/modules/screening/hooks/shared/parsing.hook";
import { getApplications } from "@/modules/screening/apis/getApplications";
import { addApplications } from "@/modules/screening/apis/addApplications";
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

        // Keep legacy application rows fresh while ingestion progress reports
        // completion independently. The timeout matches the per-job counters.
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

            rememberIntake(queryClient, variables.screening_id, data);
            void queryClient.invalidateQueries({ queryKey: ResumeParsingQueryKeys.active(variables.screening_id) });
        },

        onError: async (error, { screening_id }) => {
            if (!(error instanceof ApiError && error.status === 409)) return;
            const options = activeParsingOptions(queryClient, screening_id);
            await queryClient.cancelQueries({ queryKey: options.queryKey, exact: true });
            // Keep the intake error available to the form if discovery also fails.
            await queryClient.fetchQuery(options).catch(() => {});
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
