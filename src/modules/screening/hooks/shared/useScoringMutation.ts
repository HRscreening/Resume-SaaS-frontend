import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApplicationQueryKeys, ScreeningResultsQueryKeys, ResumeScoringQueryKeys, ScreeningUsageQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { addActiveBatch, recheckActiveBatches } from "@/modules/screening/hooks/shared/batchLifecycle";
import { screenResume } from "@/modules/screening/apis/screenings.api"
import { AnalyticsEvent, useAnalytics } from "@/analytics";




/**
 * Used for Both Screening of Applications and Rescoring of already Scored Applications. This hook is used to perform the screen/rescore operation and update the relevant queries in the cache.
 * It invalidates the applications query to refetch the updated list of applications and updates the active batches and scoring results in the cache.
 * The mutation function takes an object with screeningId, resumeIds, and an optional isRescore flag. The onSuccess callback handles the cache updates after a successful mutation.
 * 
 * @returns {object} - An object containing the mutateAsync function to trigger the mutation and the isPending boolean indicating the mutation status.

*/
export function useScoringMutation(
    options?: {
        successMessage?: string;
        errorMessage?: string;
    }
) {
    const queryClient = useQueryClient();
    const analytics = useAnalytics();

    return useMutation({
        mutationFn: screenResume,
        onMutate: (variables) => {
            if (variables.isRescore) {
                analytics.track(AnalyticsEvent.RESCORING_STARTED, {
                    screeningId: variables.screeningId,
                    resumeCount: variables.resumeIds.length,
                });
            }
        },

        onSuccess: (data, variables) => {
            

            // Only invalidate applications query if this is not a rescore operation, as rescoring does not change the list of applications.
            if (!variables.isRescore) {
                queryClient.invalidateQueries({
                    queryKey: ApplicationQueryKeys.screening(
                        variables.screeningId
                    ),
                });
            }

            queryClient.invalidateQueries({
                queryKey: ScreeningResultsQueryKeys.screening(
                    variables.screeningId,
                ),
            });

            // Each resume sent spends one analysis, so the remaining quota
            // the toolbar checks against is stale. ["usage"] prefix-matches
            // the user-scoped key.
            queryClient.invalidateQueries({ queryKey: ["usage"] });

            // Scoring a resume changes resumes_scored for this job.
            queryClient.invalidateQueries({
                queryKey: ScreeningUsageQueryKeys.screening(
                    variables.screeningId,
                ),
            });


            // console.log("Screening applications successful:", data);

            // Show the batch at once. A batch that was already running comes
            // back with no rows; it still gets a panel. The recheck confirms
            // against the server and keeps polling until it finishes.
            if (data?.batch_id) {
                if (data.data?.length) {
                    queryClient.setQueryData(
                        ResumeScoringQueryKeys.getActiveScorings(variables.screeningId, data.batch_id),
                        { total: data.data.length, resumes: data.data },
                    );
                }
                addActiveBatch(queryClient, variables.screeningId, "scoring", data.batch_id);
            }
            recheckActiveBatches(queryClient, variables.screeningId);
        },

        gcTime: 6 * 60 * 60 * 1000,
    });
}