import { usePendingRescore } from "@/modules/screening/hooks/shared/usePendingRescore";
import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useParams, } from "@tanstack/react-router";
import { useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { useScreening } from "@/modules/screening/hooks/shared/useScreening"
import { useSaveScreeningStagesMutation, useChangeCandidateStageMutation } from "@/modules/screening/hooks/screening/queries/stages.query"
import { useCandidateQuery } from "@/modules/screening/hooks/screening/custom/useCandidateQuery";
import type { StagesMap, HiringStage } from "@/types";
import { ANALYSIS_SHEET_WIDTH } from "@/modules/screening/components/Screening/AnalysisSheet";
import { CandidatesTable } from "@/modules/screening/components/Screening/CandidatesTable";
import { toast } from "sonner";
import { useGetBatchesQuery } from "@/modules/screening/hooks/shared/batch.hook";
import ResumeScoringProgress from "@/modules/screening/components/Screening/resumeScoringProgress";
import { ApplicationQueryKeys, ScreeningResultsQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";
import { SelectedCandidatesProvider, useSelectedCandidates } from "@/modules/screening/hooks/screening/custom/useSelectedCandidates";
import type { RubricCategory } from "@/types";
import { DEFAULT_STAGES } from "@/lib/stages";
import { StagesDialog } from "@/components/screening/StagesDialog";
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import { ScreeningToolbar } from "@/modules/screening/components/Screening/filters/ScreeningToolbar";
import { CustomMenuButton } from "@/modules/screening/components/shared/MenuButton"
import { type ScreeningDetailsSearchParams } from "@/modules/screening/types/searchSchema"
import { CircleCheck, Archive, RefreshCw, Trash2 } from "lucide-react";
import AnalysisSheetSkeleton from "@/modules/screening/components/Screening/AnalysisSheetSkeleton";
import CandidateMultiSelectToolBar from "@/modules/screening/components/Screening/CandidateMultiSelectToolBar";
import { useAccount } from "@/hooks/useAccount";
import { useGuide } from "@/guides";
import { ApiError, listVoiceCalls } from "@/lib/api";
import { voiceQueryKeys } from "@/lib/voiceQueryKeys";


const tableOptions = ["All", "Active", "Archived", "Deleted"];

type TableOptions = typeof tableOptions[number];

const options = [
    { icon: <CircleCheck size={12} />, label: tableOptions[1] },
    { icon: <Archive size={12} />, label: tableOptions[2] },
    { icon: <Trash2 size={12} />, label: tableOptions[3] }
]

type Sections = "Applications" | "Screening";

const PAGE_SIZE = 30;

interface ScreeningDetailProps {
    setCurrentTab: (tab: Sections) => void;
}



function ScreeningDetailContent({
    setCurrentTab,
}: ScreeningDetailProps) {
    const { id } = useParams({ strict: false }) as { id: string };
    const { canWrite } = useAccount();
    const guide = useGuide();
    const queryClient = useQueryClient();

    const { search} = useScreeningDetailsNavigation();
    const { data: active_batches, isLoading: isLoadingBatches } = useGetBatchesQuery(id);

    const { selectedCandidates, showSelectedOnly, clearSelection } = useSelectedCandidates();
    const startingRescore = usePendingRescore(id, clearSelection);

    const [showStages, setShowStages] = useState(false);
    const hasStartedScreeningGuide = useRef(false);
    const hasStartedScreeningCandidatesGuide = useRef(false);


    const { screening ,isPending: isJobDetailsFetching, error } = useScreening(id);

    const changeStageMutation = useChangeCandidateStageMutation(id);
    const saveStagesMutation = useSaveScreeningStagesMutation(id, screening!);


    const candidateQuery = useCandidateQuery(id, { limit: PAGE_SIZE });


    const { query: ScreeningResultsQuery, setScreenType } = candidateQuery;
    const { data, error: resultsError, isLoading, isFetching, fetchNextPage, isFetchingNextPage, hasNextPage, refetch } = ScreeningResultsQuery;




    const candidates = data?.pages.flatMap((page) => page.items) ?? []
    const { data: voiceCalls } = useQuery({
        queryKey: voiceQueryKeys.calls(id),
        queryFn: () => listVoiceCalls(id),
        enabled: search.tab === "Screening" && candidates.length > 0,
        staleTime: 15_000,
        refetchInterval: query => {
            const calls = query.state.data;
            if (calls?.some(call => ["calling", "in_interview", "processing"].includes(call.display_status))) return 3000;
            return calls?.some(call => call.display_status === "queued") ? 15_000 : false;
        },
    });
    const previousVoiceCalls = useRef<{ screeningId: string; calls: typeof voiceCalls } | undefined>(undefined);
    useEffect(() => {
        const previous = previousVoiceCalls.current;
        previousVoiceCalls.current = { screeningId: id, calls: voiceCalls };
        if (!voiceCalls || !previous?.calls || previous.screeningId !== id || previous.calls === voiceCalls) return;

        void queryClient.invalidateQueries({ queryKey: ScreeningResultsQueryKeys.screening(id) });
        void queryClient.invalidateQueries({ queryKey: voiceQueryKeys.candidates(id) });
    }, [id, queryClient, voiceCalls]);
    const interviewRound = data?.pages[0]?.interview_round ?? { id: null, state: "none" as const };
    const analysisOpen = search.tab === "Screening" && search.screenId != undefined;
    const requestSignature = useMemo(() => JSON.stringify([id, candidateQuery.state]), [candidateQuery.state]);
    const previousRequestSignature = useRef(requestSignature);
    const recoveringCursor = useRef(false);

    useEffect(() => {
        if (previousRequestSignature.current === requestSignature) return;
        previousRequestSignature.current = requestSignature;
        clearSelection();
        if ((data?.pages.length ?? 0) > 1) void queryClient.resetQueries({ queryKey: ScreeningResultsQueryKeys.getScreenings(id, candidateQuery.state), exact: true });
    }, [clearSelection, requestSignature, data?.pages.length, queryClient, id, candidateQuery.state]);

    useEffect(() => {
        if (!(resultsError instanceof ApiError) || resultsError.status !== 400 || !data?.pages.length) {
            if (!resultsError) recoveringCursor.current = false;
            return;
        }
        if (recoveringCursor.current) return;
        recoveringCursor.current = true;
        void queryClient.resetQueries({
            queryKey: ScreeningResultsQueryKeys.getScreenings(id, candidateQuery.state),
            exact: true,
        });
    }, [candidateQuery.state, data?.pages.length, id, queryClient, resultsError]);

    useEffect(() => {
        if (
            !canWrite ||
            isJobDetailsFetching ||
            isLoading ||
            isLoadingBatches ||
            candidates.length > 0 ||
            screening?.screened_cnt !== 0 ||
            (active_batches?.scoring_batch_ids?.length ?? 0) > 0 ||
            hasStartedScreeningGuide.current ||
            guide.isRunning
        ) {
            return;
        }

        hasStartedScreeningGuide.current = true;
        guide.startGuide("screening");
    }, [
        canWrite,
        isJobDetailsFetching,
        isLoading,
        isLoadingBatches,
        candidates.length,
        screening?.screened_cnt,
        active_batches?.scoring_batch_ids?.length,
        guide.isRunning,
        guide.startGuide,
    ]);

    useEffect(() => {
        if (
            !canWrite ||
            isJobDetailsFetching ||
            isLoading ||
            candidates.length === 0 ||
            hasStartedScreeningCandidatesGuide.current ||
            guide.isRunning
        ) {
            return;
        }

        hasStartedScreeningCandidatesGuide.current = true;
        guide.startGuide("screening_candidates");
    }, [
        canWrite,
        isJobDetailsFetching,
        isLoading,
        candidates.length,
        guide.isRunning,
        guide.startGuide,
    ]);




    if (isJobDetailsFetching && !screening) {
        return (
            <div className="px-4 pt-6 sm:px-6 sm:pt-8 md:px-8 max-w-5xl mx-auto">
                <div className="h-7 w-64 bg-[#E8E5DF] rounded animate-pulse mb-3" />
                <div className="h-4 w-32 bg-[#E8E5DF] rounded animate-pulse mb-6" />
                <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="bg-white rounded-2xl border border-[#E8E5DF] p-5">
                            <div className="h-4 w-40 bg-[#E8E5DF] rounded animate-pulse mb-3" />
                            <div className="h-3 w-full bg-[#F5F3EE] rounded animate-pulse mb-2" />
                            <div className="h-3 w-3/4 bg-[#F5F3EE] rounded animate-pulse" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!screening) {
        return (
            <div className="p-4 sm:p-6 md:p-8 text-center">
                <p className="text-sm text-[#737373]">
                    {error instanceof Error ? error.message : "Screening not found."}
                </p>
                <Link to="/screenings" className="text-sm text-[#0F0F0F] underline mt-2 inline-block">
                    Back to screenings
                </Link>
            </div>
        );
    }



    const rubricCategories: RubricCategory[] = (screening.rubric as any)?.categories ?? [];
    const stagesMap: StagesMap = screening.stages ?? DEFAULT_STAGES;
    const totalCandidates = data?.pages[0]?.total_count ?? screening.screened_cnt ?? 0;

    const tableControls = (
        <div className="my-3 flex items-center justify-between gap-2">
            <ScreeningToolbar screeningId={id} candidateQuery={candidateQuery} stages={stagesMap} categories={rubricCategories} />
            <div className="flex h-9 shrink-0 items-center rounded-lg border border-[#D4D4D4]">
                <CustomMenuButton selectedOption={search.screenType} options={options} triggerClassName="h-full rounded-r-none border-0 hover:bg-[#E8E5DF]" handleOptionClick={(option: TableOptions) => {
                    setScreenType(option as ScreeningDetailsSearchParams["screenType"]);
                    clearSelection();
                }} align="end" />
                <button
                    type="button"
                    aria-label="Refresh screening results"
                    title="Refresh screening results"
                    disabled={isFetching}
                    onClick={() => void refetch()}
                    className="h-full w-9 shrink-0 inline-flex items-center justify-center rounded-r-[7px] border-l border-[#D4D4D4] text-[#737373] hover:bg-[#E8E5DF] hover:text-[#0F0F0F] cursor-pointer disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#737373]"
                >
                    <RefreshCw size={15} className={isFetching ? "animate-spin" : undefined} />
                </button>
            </div>
        </div>
    );

    if (
        candidates.length === 0 &&
        screening.screened_cnt === 0 &&
        !active_batches?.scoring_batch_ids?.length
    ) {
        return (
            <div>
                {tableControls}

                {resultsError && !(resultsError instanceof ApiError && resultsError.status === 400 && data?.pages.length) && (
                    <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        <span>{resultsError instanceof Error ? resultsError.message : "Unable to load screening results."}</span>
                        <button type="button" onClick={() => void refetch()} className="shrink-0 font-medium underline underline-offset-2">Retry</button>
                    </div>
                )}
                <div className="p-4 sm:p-6 md:p-8 text-center">
                    <p className="text-sm text-[#737373]">
                        No candidates have been scored yet. Upload resumes to start scoring.
                    </p>
                    <span
                        data-guide="screening_empty_state"
                        className="text-sm text-[#0F0F0F] underline mt-2 inline-block cursor-pointer"
                        onClick={() => {
                            setCurrentTab("Applications");
                        }}
                    >
                        Start Screening
                    </span>
                </div>
            </div>
        );
    }


    // ! to be fixed: this is a hack to avoid TS error, but it should be fixed in the future
    async function handleCandidateStageChange(
        applicationId: string,
        scoreId: string | null,
        next: HiringStage
    ) {
        await changeStageMutation.mutateAsync({
            applicationId,
            scoreId,
            stage: next,
        });
    }

    return (
        <div>
            {startingRescore && <p role="status" className="my-3 text-sm text-[#737373]">Starting rescoring for the selected candidates...</p>}
            <div className="w-full">
                <div className="my-4 space-y-3">
                    {active_batches?.scoring_batch_ids?.map((batch_id) => (
                        <ResumeScoringProgress key={`scoring-${batch_id}`} screening_id={id} batch_id={batch_id} />
                    ))}
                </div>

                {tableControls}

                {resultsError && !(resultsError instanceof ApiError && resultsError.status === 400 && data?.pages.length) && (
                    <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        <span>{resultsError instanceof Error ? resultsError.message : "Unable to load screening results."}</span>
                        <button type="button" onClick={() => void refetch()} className="shrink-0 font-medium underline underline-offset-2">Retry</button>
                    </div>
                )}


                <div className="overflow-x-auto">
                    {(candidates.length > 0 ||
                        (totalCandidates > 0) ||
                        (!showSelectedOnly)) &&
                        (() => {
                            const selectedList = candidates
                                .filter(candidate => selectedCandidates.has(candidate.application_id));
                            const tableCandidates = showSelectedOnly ? selectedList : candidates;
                            return (
                                <CandidatesTable
                                    screening_id={id}
                                    candidates={tableCandidates}
                                    interviewRound={interviewRound}

                                    loading={isLoading}
                                    hasMore={hasNextPage && !resultsError}
                                    loadingMore={isFetchingNextPage}
                                    onLoadMore={fetchNextPage}
                                    backgGroundFetching={isFetching}

                                    categories={rubricCategories}

                                    stages={stagesMap}
                                    onCandidateStageChange={handleCandidateStageChange}
                                    onManageStages={canWrite ? () => setShowStages(true) : undefined}

                                />
                            );
                        })()}
                </div>

                {/* Skeleton placeholder for the analysis sheet while data is loading.
                    The real AnalysisSheet mounts inside CandidateRow, so it doesn't
                    exist until candidate data arrives. This fills the 600px gap. */}
                {(isLoading || candidates.length === 0) && analysisOpen && (
                    <AnalysisSheetSkeleton />
                )}


                <StagesDialog
                    open={showStages}
                    onClose={() => setShowStages(false)}
                    stages={stagesMap}
                    onSave={saveStagesMutation.mutateAsync}
                    isSaving={saveStagesMutation.isPending}
                />
            </div>


            {/* NOTE: This component can also directly use multiselectopen and setMultiselectopen by calling the same hook.Can be added leaving now */}
            
            { candidates.length > 0 && !isLoading && search.tab === "Screening" &&
                <CandidateMultiSelectToolBar
                    candidates={candidates}
                    totalMatchingCount={totalCandidates}
                    startingRescore={startingRescore}
                    analysisOpen={analysisOpen}
                    stages={screening.stages}
                    type={search.screenType}
                />
            }
        </div>
    );
}





export default function ScreeningDetail({
    setCurrentTab,
}: ScreeningDetailProps) {
    const { id, } = useParams({ strict: false }) as { id: string };
    return (
        <SelectedCandidatesProvider screening_id={id} >
            <ScreeningDetailContent
                setCurrentTab={setCurrentTab}
            />
        </SelectedCandidatesProvider>
    );
}
