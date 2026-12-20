import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';
import { ApplicationQueryKeys } from '@/modules/shared/queryKeys/screeningQueryKeys';
import { useState, useEffect, useRef } from "react";
import { Link, useParams, useNavigate } from "@tanstack/react-router";
import { ApplicationTable } from "@/modules/screening/components/Application/application_table";
import { CustomMenuButton } from "@/modules/screening/components/shared/MenuButton";
import { useSelectedApplications, SelectedApplicationsProvider } from "@/modules/screening/hooks/application/custom/useSelectedApplication";
import UploadResumes from "@/modules/screening/components/uploadResumes"
import { useAuth } from "@/hooks/useAuth";
import { useAccount } from "@/hooks/useAccount";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import ResumeParsingProgress from "@/modules/screening/components/Application/resumeParsingProgress";
import ResumeScoringProgress from "@/modules/screening/components/Screening/resumeScoringProgress";
import { useGetBatchesQuery } from "@/modules/screening/hooks/shared/batch.hook";
import { ApplicationsToolbar } from "@/modules/screening/components/Application/filters/ApplicationToolbar";
import { APPLICATION_FILTER_KEYS, DEFAULT_MIN, DEFAULT_MAX, type ScreeningDetailsSearchParams } from "@/modules/screening/types/searchSchema";
import { Archive, CircleCheck, RefreshCw, Trash2 } from 'lucide-react'
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import { useApplicationQuery } from "@/modules/screening/hooks/application/custom/useApplicationQuery"
import InfoSheetSkeleton from "@/modules/screening/components/Application/InfoSheetSkeleton";
import ApplicationMultiSelectToolBar from "@/modules/screening/components/Application/MultiSelectToolBar";
import { useScreeningQuery } from '@/modules/screening/hooks/screening/queries/screening.query';
import { useGuide } from "@/guides";

const PAGE_SIZE = 30;




const tableOptions = ["All", "Active", "Archived", "Deleted"];

type TableOptions = typeof tableOptions[number];

const options = [
    { icon: <CircleCheck size={12} />, label: tableOptions[1] },
    { icon: <Archive size={12} />, label: tableOptions[2] },
    { icon: <Trash2 size={12} />, label: tableOptions[3] }
]

interface ApplicationPageProps {
    screening_id: string;
    onTabChange?: (tab: "Applications" | "Screening") => void;

}

export function ApplicationPage({ screening_id, onTabChange }: ApplicationPageProps) {

    const { search } = useScreeningDetailsNavigation();
    const { user } = useAuth();
    const { canWrite } = useAccount();
    const analytics = useAnalytics();
    const guide = useGuide();

    const { data: screening } = useScreeningQuery(screening_id);
    const ApplicationQuery = useApplicationQuery(screening_id, { limit: PAGE_SIZE });
    const { query: ApplicationResultsQuery, setType, state } = ApplicationQuery;
    const { data, error: applicationsError, isLoading, isFetching, fetchNextPage, isFetchingNextPage, hasNextPage, refetch } = ApplicationResultsQuery;

    const { data: active_batches } = useGetBatchesQuery(screening_id);


    const { selectedApplications, showSelectedOnly, clearSelection } = useSelectedApplications(); // Custom hook to manage selected applications state
    const [showUploadMore, setShowUploadMore] = useState(false);
    const hasStartedEmptyApplicationsGuide = useRef(false);
    const hasStartedApplicationsTableGuide = useRef(false);




    const hasActiveParsing = (active_batches?.parsing_batch_ids?.length ?? 0) > 0;
    // Scoring is started from this tab, so its progress shows here too.
    const scoringPanels = (active_batches?.scoring_batch_ids?.length ?? 0) > 0 ? (
        <div className="my-4 space-y-3">
            {active_batches?.scoring_batch_ids?.map((batch_id) => (
                <ResumeScoringProgress key={`scoring-${batch_id}`} screening_id={screening_id} batch_id={batch_id} />
            ))}
        </div>
    ) : null;
    const applications = data?.pages.flatMap(page => page.items) ?? [];
    const queryClient = useQueryClient();
    const signature = JSON.stringify([screening_id, state]);
    const previousSignature = useRef(signature);
    useEffect(() => {
        if (previousSignature.current !== signature) {
            previousSignature.current = signature;
            clearSelection();
            if ((data?.pages.length ?? 0) > 1) void queryClient.resetQueries({ queryKey: ApplicationQueryKeys.getApplications(screening_id, state), exact: true });
        }
    }, [signature, clearSelection, data?.pages.length, queryClient, screening_id, state]);
    useEffect(() => {
        if (applicationsError instanceof ApiError && applicationsError.status === 400 && data?.pages.length) {
            void queryClient.resetQueries({ queryKey: ApplicationQueryKeys.getApplications(screening_id, state), exact: true });
        }
    }, [applicationsError, data?.pages.length, queryClient, screening_id, state]);
    // Only the unfiltered active list can show the initial upload state.
    const isUnfilteredActiveView = state.appType === "Active" &&
        !APPLICATION_FILTER_KEYS.some(key => state[key] !== undefined && state[key] !== "") &&
        !state.appActivityTime && !state.appStages?.length && !state.appQuery && !applicationsError &&
        (state.appExperience.min ?? DEFAULT_MIN) === DEFAULT_MIN &&
        (state.appExperience.max ?? DEFAULT_MAX) === DEFAULT_MAX;

    useEffect(() => {
        if (
            !user?.id ||
            isLoading ||
            isFetching ||
            applications.length > 0 ||
            !isUnfilteredActiveView ||
            hasActiveParsing ||
            !canWrite
        ) {
            return;
        }

        if (!hasStartedEmptyApplicationsGuide.current) {
            hasStartedEmptyApplicationsGuide.current = true;
            guide.startGuide("applications");
        }
    }, [
        user?.id,
        guide.startGuide,
        isLoading,
        isFetching,
        applications.length,
        hasActiveParsing,
        isUnfilteredActiveView,
        canWrite,
    ]);

    useEffect(() => {
        if (
            !user?.id ||
            isLoading ||
            isFetching ||
            applications.length === 0 ||
            hasStartedApplicationsTableGuide.current ||
            guide.isRunning
        ) {
            return;
        }

        hasStartedApplicationsTableGuide.current = true;
        guide.startGuide("applications_table");
    }, [
        user?.id,
        guide.startGuide,
        guide.isRunning,
        isLoading,
        isFetching,
        applications.length,
    ]);

    const renderTableControls = (showAddResumesButton = true) => (
        <div className="my-3 w-full flex justify-between items-center gap-4">
            <ApplicationsToolbar applicationQuery={ApplicationQuery} stages={screening?.stages ?? {}} />

            <div className="shrink-0 flex items-center gap-2">
                {showAddResumesButton && (
                    <button
                        type="button"
                        className="h-9 px-3 rounded-lg bg-[#0F0F0F] text-white text-sm font-medium cursor-pointer"
                        disabled={!canWrite || search.appType !== "Active"}
                        onClick={() => {
                            setShowUploadMore((visible) => {
                                const next = !visible;
                                if (next) analytics.track(AnalyticsEvent.RESUME_UPLOAD_PANEL_OPENED, {
                                    screeningId: screening_id,
                                    uploadedCount: applications.length,
                                });
                                return next;
                            });
                        }}
                    >
                        {showUploadMore ? "Cancel" : "Add Resumes"}
                    </button>
                )}
                <div className="flex h-9 items-center rounded-lg border border-[#D4D4D4]">
                    <CustomMenuButton selectedOption={search.appType} options={options} triggerClassName="h-full rounded-r-none border-0 hover:bg-[#E8E5DF]" handleOptionClick={(option: TableOptions) => {
                        setType(option as ScreeningDetailsSearchParams["appType"]);
                        clearSelection();
                    }} />
                    <button
                        type="button"
                        aria-label="Refresh applications"
                        title="Refresh applications"
                        disabled={isFetching}
                        onClick={() => void refetch()}
                        className="h-full w-9 shrink-0 inline-flex items-center justify-center rounded-r-[7px] border-l border-[#D4D4D4] text-[#737373] hover:bg-[#E8E5DF] hover:text-[#0F0F0F] cursor-pointer disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#737373]"
                    >
                        <RefreshCw size={15} className={isFetching ? "animate-spin" : undefined} />
                    </button>
                </div>
            </div>
        </div>
    );

    if (
        applications.length === 0 &&
        !isLoading &&
        isUnfilteredActiveView &&
        hasActiveParsing
    ) {
        return (
            <div className="space-y-4">
                {renderTableControls()}
                <div className="my-4 space-y-3">
                    {active_batches?.parsing_batch_ids?.map((batch_id) => (
                        <ResumeParsingProgress
                            key={`parsing-${batch_id}`}
                            screening_id={screening_id}
                            batch_id={batch_id}
                        />
                    ))}
                </div>

                <p className="text-sm text-[#737373] text-center">
                    Applications are being processed and will appear here soon.
                </p>
            </div>
        );
    }

    if (applications.length === 0 && !isLoading && !isFetching && !hasActiveParsing && isUnfilteredActiveView && canWrite) {
        return (
            <div>
                {renderTableControls(false)}
                {scoringPanels}
                <div className="my-4 flex flex-col px-4 pb-6 sm:px-6 md:px-8 md:pb-8 gap-4">
                    <UploadResumes screening_id={screening_id} user_id={user?.id ?? ""} setShowUploadMore={setShowUploadMore} />
                </div>
            </div>
        );
    }


    return (
        <div >
            {(showUploadMore) &&
                <div className="my-4 flex flex-col px-4 pb-6 sm:px-6 md:px-8 md:pb-8 gap-4">
                    {canWrite && <UploadResumes screening_id={screening_id} user_id={user?.id ?? ""} setShowUploadMore={setShowUploadMore} />}
                </div>
            }

            <div className="my-4 space-y-3">
                {active_batches?.parsing_batch_ids?.map((batch_id) => (
                    <ResumeParsingProgress key={`parsing-${batch_id}`} screening_id={screening_id} batch_id={batch_id} />
                ))}
            </div>
            {scoringPanels}

            {renderTableControls()}
            {applicationsError && <div role="alert" className="my-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Unable to load applications. <button className="underline" onClick={() => void refetch()}>Retry</button></div>}
            {data && <p className="text-sm text-[#737373]">{(data.pages[0]?.total_count ?? applications.length).toLocaleString()} matching applications</p>}
            {
                (applications.length > 0 ||
                    (!showSelectedOnly)) &&
                (() => {
                    const selectedList = applications
                        .filter(applications => selectedApplications.has(applications.id))

                    const tableApplications = showSelectedOnly ? selectedList : applications;

                    return <ApplicationTable
                        candidates={tableApplications}
                        hasMore={hasNextPage && !applicationsError}
                        loading={isLoading}
                        backgGroundFetching={isFetching}
                        loadingMore={isFetchingNextPage}
                        onLoadMore={fetchNextPage}
                        screeningId={screening_id}
                    />
                }

                )()
            }


            {/* Skeleton placeholder for the info sheet while data is loading.
                The real InfoSheet mounts inside the application row, so it doesn't
                exist until candidate data arrives. This fills the 600px gap. */}
            {
                (isLoading || applications.length === 0) && !!search.appId && (
                    <InfoSheetSkeleton />
                )
            }


            {/* Screen action bar — sticky bottom, only in Screen mode */}
            {applications.length > 0 && !isLoading && (search.tab ?? "Applications") === "Applications" &&
                <ApplicationMultiSelectToolBar
                    applications={applications}
                    onTabChange={onTabChange}
                    analysisOpen={search.appId !== undefined}
                    type={search.appType}
                />
            }

        </div >
    );
}


interface ApplicationsProps {
    onTabChange?: (tab: "Applications" | "Screening") => void;
}


export default function Applications({ onTabChange }: ApplicationsProps) {
    const { id: screening_id } = useParams({ strict: false }) as { id: string; };
    return (
        <SelectedApplicationsProvider screening_id={screening_id} >
            <ApplicationPage screening_id={screening_id} onTabChange={onTabChange} />
        </SelectedApplicationsProvider>
    );
}
