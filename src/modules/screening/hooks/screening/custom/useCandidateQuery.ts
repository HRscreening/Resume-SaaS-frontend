// Custom Hook for managing candidate query state in a screening context. It handles URL synchronization, debounced search input, and backend request preparation.


import { useCallback } from "react";
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation"
import type { ScreeningSearchParams, ScreeningDetailsSearchParams, RangeFilter, ScreeningSortRule, MatchTierId } from "@/modules/screening/types/searchSchema";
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

        screenMatch:
            params.screenMatch?.length === 0
                ? undefined
                : params.screenMatch,

        screenCategoryScores:
            params.screenCategoryScores &&
                Object.keys(params.screenCategoryScores).length === 0
                ? undefined
                : params.screenCategoryScores,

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

    const screenSearchParams = screeningSearchSchema.parse(searchParams);




    const query = useScreeningResultsQuery(screeningId, screenSearchParams, limit, true);



    function pushState(next: ScreeningSearchParams) {
        const cleaned = cleanScreeningSearch(next);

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
    const setMatch = useCallback((match: MatchTierId[]) => pushState({ ...screenSearchParams, screenMatch: match }), [screenSearchParams]);
    const setMustHavePassed = useCallback(
        (passed: boolean | undefined) => pushState({ ...screenSearchParams, screenMustHavePassed: passed }),
        [screenSearchParams],
    );
    
    
    const setOverallRange = useCallback(
        (range: RangeFilter | undefined) => pushState({ ...screenSearchParams, screenOverallScore: range }),
        [screenSearchParams],
    );
    
    const setCategoryRange = useCallback(
        (name: string, range: RangeFilter | undefined) => {
            const next = { ...screenSearchParams.screenCategoryScores };
            if (range === undefined || (range.min === undefined && range.max === undefined)) {
                delete next[name];
            } else {
                next[name] = range;
            }
            pushState({ ...screenSearchParams, screenCategoryScores: next });
        },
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

        navigate({
            to: "/screenings/$id",
            params: { id: screeningId },
            search: (prev) => clearScreeningSearch(prev) as never,
            replace: true,
        });
    }, [navigate, screeningId]);


    return {
        state: screenSearchParams,
        setSearch: (query: string, scope?: ScreeningSearchParams['screenScope']) => navigate({
            to: "/screenings/$id",
            params: { id: screeningId },
            search: prev => ({ ...prev, screenQuery: query.trim() || undefined, screenScope: scope }) as never,
            replace: true,
        }),
        setQuery,
        setStage,
        setScreenType,
        setMatch,
        setMustHavePassed,
        setExperience,
        setOverallRange,
        setCategoryRange,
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
