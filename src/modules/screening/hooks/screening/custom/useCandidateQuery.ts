// Custom Hook for managing candidate query state in a screening context. It handles URL synchronization, debounced search input, and backend request preparation.


import { useCallback } from "react";
import { hashKey, useQueryClient } from "@tanstack/react-query";
import { ScreeningResultsQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation"
import type { ScreeningSearchParams, RangeFilter, ScreeningSortRule, CriterionFilter, OverallScoreFilter } from "@/modules/screening/types/searchSchema";
import { screeningSearchSchema, uiSearchSchema, applicationSearchSchema } from "@/modules/screening/types/searchSchema";
import { useScreeningResultsQuery } from "@/modules/screening/hooks/screening/queries/screening.query"
import type { ScreeningFilterKey } from "@/modules/screening/types/searchSchema"



interface UseCandidateQueryOptions {
    limit?: number;
}

function cleanScreeningSearch(params: ScreeningSearchParams) {
    return {
        ...params,


        screenStage:
            params.screenStage?.length === 0
                ? undefined
                : params.screenStage,

        screenCriterionFilters: params.screenCriterionFilters?.length
            ? params.screenCriterionFilters
            : undefined,

        screenSort: params.screenSort.length ? params.screenSort : undefined,


        // Resume Filters
        sName:
            params.sName === ""
                ? undefined
                : params.sName,

        sCurrentRole:
            params.sCurrentRole === ""
                ? undefined
                : params.sCurrentRole,

        sCurrentCompany:
            params.sCurrentCompany === ""
                ? undefined
                : params.sCurrentCompany,

        education:
            params.sEducation === ""
                ? undefined
                : params.sEducation,

        workEx:
            params.sWorkEx === ""
                ? undefined
                : params.sWorkEx,

        project:
            params.sProject === ""
                ? undefined
                : params.sProject,

        certification:
            params.sCertification === ""
                ? undefined
                : params.sCertification,

        achivement:
            params.sAchivement === ""
                ? undefined
                : params.sAchivement,

        pors:
            params.sPors === ""
                ? undefined
                : params.sPors,

        skills:
            params.sSkills === ""
                ? undefined
                : params.sSkills,

        languages:
            params.sLang === ""
                ? undefined
                : params.sLang,
    };
}

function clearScreeningSearch(prev: any) {
    const currentScreeningState = screeningSearchSchema.parse(prev);
    return {
        ...uiSearchSchema.parse(prev),
        ...applicationSearchSchema.parse(prev),
        ...screeningSearchSchema.parse({}),
        screenType: currentScreeningState.screenType,
    };
}


export function useCandidateQuery(screeningId: string, options: UseCandidateQueryOptions = {}) {
    const { limit = 30 } = options;

    const { search: searchParams, navigate } = useScreeningDetailsNavigation();
    const queryClient = useQueryClient();

    const screenSearchParams = screeningSearchSchema.parse(searchParams);




    const query = useScreeningResultsQuery(screeningId, screenSearchParams, limit, true);

    function resetPagination(next: ScreeningSearchParams) {
        const currentKey = ScreeningResultsQueryKeys.getScreenings(screeningId, screenSearchParams);
        const nextKey = ScreeningResultsQueryKeys.getScreenings(screeningId, next);
        if (hashKey(currentKey) !== hashKey(nextKey)) {
            queryClient.removeQueries({ queryKey: nextKey, exact: true, type: "inactive" });
        }
    }

    function pushState(next: ScreeningSearchParams) {
        const cleaned = cleanScreeningSearch(next);
        resetPagination(screeningSearchSchema.parse(cleaned));

        navigate({
            to: "/screenings/$id",
            params: { id: screeningId },
            search: (prev) => ({
                ...prev,
                ...cleaned,
            }) as never,
            replace: true,
        });
    }

    const setScreenType = useCallback(
        (type: ScreeningSearchParams["screenType"]) => {
            pushState({
                ...screenSearchParams,
                screenType: type,
            });
        },
        [screenSearchParams]
    );

    const setQuery = useCallback(
        (query: string) => {
            const trimmed = query.trim();
            pushState({
                ...screenSearchParams,
                screenQuery: trimmed || undefined,
            });
        },
        [screenSearchParams]
    );

    const setExperience = useCallback(
        (experience: RangeFilter) => {
            pushState({
                ...screenSearchParams,
                sExp: experience,
            });
        },
        [screenSearchParams]
    );

    // Setters — each one resets to page 1 when filter criteria change so the

    const setStage = useCallback((stage: string[]) => pushState({ ...screenSearchParams, screenStage: stage }), [screenSearchParams]);
    const setMustHavePassed = useCallback(
        (passed: boolean | undefined) => pushState({ ...screenSearchParams, screenMustHavePassed: passed }),
        [screenSearchParams],
    );


    const setScoreFilters = useCallback(
        (overallScore: OverallScoreFilter | undefined, criteria: CriterionFilter[]) => pushState({
            ...screenSearchParams,
            screenOverallScore: overallScore,
            screenCriterionFilters: criteria,
        }),
        [screenSearchParams],
    );

    const setSort = useCallback((sort: ScreeningSortRule[]) => pushState({ ...screenSearchParams, screenSort: sort }), [screenSearchParams]);

    const setActivityTime = useCallback(
        (activityTime: ScreeningSearchParams["screenActivityTime"]) =>
            pushState({ ...screenSearchParams, screenActivityTime: activityTime }),
        [screenSearchParams],
    );



    const setFilter = useCallback(
        <K extends ScreeningFilterKey>(
            key: K,
            value: ScreeningSearchParams[K]
        ) => {
            console.log("Setting filter:", key, value);
            pushState({
                ...screenSearchParams,
                [key]: value,
            });
        },
        [screenSearchParams]
    );

    const clearAll = useCallback(() => {
        resetPagination(screeningSearchSchema.parse({ screenType: screenSearchParams.screenType }));

        navigate({
            to: "/screenings/$id",
            params: { id: screeningId },
            search: (prev) => clearScreeningSearch(prev) as never,
            replace: true,
        });
    }, [navigate, screeningId, screenSearchParams, queryClient]);


    return {
        state: screenSearchParams,
        setSearch: (query: string, scope?: ScreeningSearchParams['screenScope']) => pushState({
            ...screenSearchParams,
            screenQuery: query.trim() || undefined,
            screenScope: query.trim() ? scope : undefined,
        }),
        setQuery,
        setStage,
        setScreenType,
        setMustHavePassed,
        setExperience,
        setScoreFilters,
        setRoundScore: (round: "Voice" | "Interview", range: RangeFilter | undefined) => pushState({
            ...screenSearchParams,
            [round === "Voice" ? "screenVoiceOverallScore" : "screenInterviewOverallScore"]: range,
        }),
        setRoundRecommendation: (round: "Voice" | "Interview", recommendation: ScreeningSearchParams["screenVoiceRecommendation"]) => pushState({
            ...screenSearchParams,
            [round === "Voice" ? "screenVoiceRecommendation" : "screenInterviewRecommendation"]: recommendation,
        }),
        setSort,
        setActivityTime,
        setFilter,
        clearAll,
        // Surface the underlying query for parent components that need
        // loading/data signals alongside the URL-state setters.
        query,
    };
}


export type CandidateQuery = ReturnType<typeof useCandidateQuery>;
