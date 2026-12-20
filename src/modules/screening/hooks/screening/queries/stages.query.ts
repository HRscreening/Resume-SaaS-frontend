import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveScreeningStages, updateCandidateStage } from "@/modules/screening/apis/stages";
import type { StagesMap, Screening, HiringStage } from "@/modules/screening/types/screening.type";
import { ApplicationQueryKeys, ScreeningResultsQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import  {ScreeningQueryKeys} from "@/modules/shared/queryKeys/screeningQueryKeys"
import { AnalyticsEvent, useAnalytics } from "@/analytics";


export function useChangeCandidateStageMutation(screeningId: string) {
    const queryClient = useQueryClient();
    const analytics = useAnalytics();

    return useMutation({
        mutationFn: ({ applicationId, scoreId, stage }: {
            applicationId: string;
            scoreId: string | null;
            stage: HiringStage;
        }) => {
            // console.log("mutationFn", scoreId, stage);
            return updateCandidateStage(screeningId, applicationId, stage)
        },
        onSuccess: (_data, variables) => {
            if (variables.scoreId) analytics.track(AnalyticsEvent.FUNNEL_STAGE_CHANGED, {
                screeningId,
                scoreId: variables.scoreId,
                stage: variables.stage,
            });
        },

        onMutate: async ({ applicationId, stage }) => {

            await queryClient.cancelQueries({
                queryKey: ScreeningResultsQueryKeys.screening(screeningId),
            });

            const previous = queryClient.getQueriesData({
                queryKey: ScreeningResultsQueryKeys.screening(screeningId),
            });

            previous.forEach(([key]) => {
                queryClient.setQueryData(key, (old: any) => {
                    if (!old) return old;

                    return {
                        ...old,
                        pages: old.pages.map((page: any) => ({
                            ...page,
                            items: page.items.map((candidate: any) =>
                                candidate.application_id === applicationId
                                    ? {
                                        ...candidate,
                                        stage,
                                    }
                                    : candidate
                            ),
                        })),
                    };
                });
            });

            return { previous };
        },

        onError: (_err, _variables, context) => {
            context?.previous.forEach(([key, data]) => {
                queryClient.setQueryData(key, data);
            });
        },

        onSettled: () => {
            queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
            queryClient.resetQueries({ queryKey: ApplicationQueryKeys.screening(screeningId) });
        },
    });
}


export function useSaveScreeningStagesMutation(id: string, screening: Screening) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (next: StagesMap) => saveScreeningStages(id, next),
        onMutate: async (next) => {
            await queryClient.cancelQueries({ queryKey: ScreeningQueryKeys.getScreening(id) });
            const prev = queryClient.getQueryData<typeof screening>(ScreeningQueryKeys.getScreening(id));
            queryClient.setQueryData(
                ScreeningQueryKeys.getScreening(id),
                (old: typeof screening) => (old ? { ...old, stages: next } : old),
            );
            return { prev };
        },
        onError: (_err, _next, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(ScreeningQueryKeys.getScreening(id), ctx.prev);
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ScreeningQueryKeys.getScreening(id)});
        },
    });
}