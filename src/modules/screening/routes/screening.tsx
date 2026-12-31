import { BackLink } from "@/components/layout/BackLink";
import { useState, useRef, useEffect, useCallback } from "react";
import { Link, useParams, useNavigate, useSearch } from "@tanstack/react-router";
// import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScreeningQuery } from "@/modules/screening/hooks/screening/queries/screening.query"
import { useJobCounts } from "@/modules/screening/hooks/shared/jobCounts";
import { JobCountsLine } from "@/modules/screening/components/shared/JobCountsLine";
import {AnalyticsEvent, useAnalytics} from "@/analytics";
import type { RubricCategory } from "@/types";
import { formatDate, truncate } from "@/lib/utils";
import { RubricModal } from "@/components/screening/RubricModal";
import { ActionButton } from "@/modules/screening/components/shared/ActionButton";
import { toast } from "sonner";
import {
    FileText,
    NotebookPen,
    Link as Link2,
    Upload,
    RotateCcw,
    Mic,
    Download,
    Video,
    Bell,
} from "lucide-react";

import Applications from "@/modules/screening/tabs/applications"
import Screening from "@/modules/screening/tabs/screeningTab"
import ResumeParsingProgress from "@/modules/screening/components/Application/resumeParsingProgress";

import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import { useAccount } from "@/hooks/useAccount";

import { useScreening } from "@/modules/screening/hooks/shared/useScreening"
import { useApplicationQuery } from "@/modules/screening/hooks/application/custom/useApplicationQuery";

import ScreeningSkeleton from "@/modules/screening/components/skeletons/ScreeningSkeleton"
import ActivityDrawer from "@/modules/screening/components/Screening/ActivityDrawer";
import JobListingSheet from "@/modules/screening/components/Screening/JobListingSheet";

export const sectionTabs = ["Applications", "Screening"] as const;

export type Sections = typeof sectionTabs[number];



export default function ScreeningDetail() {
    const { id } = useParams({ strict: false }) as { id: string };
    const analytics = useAnalytics();

    const { search, navigate, setTab, openActivity } = useScreeningDetailsNavigation();

    const currentTab: Sections = search.tab ?? "Applications";

    const { canWrite } = useAccount()

    const [showRubric, setShowRubric] = useState(false)
    const [jobListingOpen, setJobListingOpen] = useState(false);


    const analysisOpen = (search.screenId != null && search.tab == "Screening") || (search.appId != null && search.tab === "Applications");
    const activityOpen = search.activityOpen === 1 || search.activityOpen === "1";
    const sidePanelOpen = analysisOpen || activityOpen || jobListingOpen;


    const { screening, isPending: isLoading, error, viewJD, exporting, handleExport } = useScreening(id);


    // Live per-job counts: the header line and the numbers on the tabs.
    const jobCounts = useJobCounts(id);
    const tabCount = (tab: Sections) =>
        jobCounts ? (tab === "Applications" ? jobCounts.toScreen : jobCounts.screened) : null;


    const viewedRef = useRef(false);

    useEffect(() => {
        if (!viewedRef.current && id) {
            analytics.track(AnalyticsEvent.SCREENING_VIEWED, { screeningId: id });
            viewedRef.current = true;
        }
    }, [analytics, id])


    const changeTab = useCallback((tab: Sections) => {
        setTab(tab);
        analytics.track(AnalyticsEvent.TAB_SWITCHED, { tab, screeningId: id });
    }, [navigate, id]);



    // Cold-cache first paint: render a lightweight skeleton instead of a
    // full-page spinner. The same screening fetch is in flight in the
    // background — when it lands, the full UI swaps in.
    if ((isLoading && !screening)) {
        // console.log("Rendering skeleton for screening detail page", { id });
        return (
            <ScreeningSkeleton />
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

    // Backend's `total` is authoritative for pagination. Fall back to the
    // screening's scored count while the first page is still loading, so the
    // page UI doesn't flash empty before the response lands.
    // const totalCandidates = serverTotal || screening.scored_resumes || screening.total_resumes || candidates.length;
    // const hasAnyCandidates = candidates.length > 0 || totalCandidates > 0;
    // // The current page has no rows, but filters are active and the screening
    // // does have scored candidates — i.e. the filters just matched nothing. Keep
    // // the action buttons visible (so the toolbar stays put) but disable the ones
    // // that operate on visible rows.
    // const filtersMatchedNothing =
    //     candidates.length === 0 && hasActiveFilters(queryState) && screening.scored_resumes > 0;

    return (

        <div
            // On md+, push the page content left to make room for the open
            // analysis sheet (600 px). On mobile the sheet overlays full-screen
            // (see AnalysisSheet) so no shift is needed — pushing 600 px on a
            // 320 px viewport would hide the page entirely.
            className={`flex flex-col transition-[margin] duration-200 ease-out ${sidePanelOpen ? "md:mr-150" : ""}`}
        >
            {/* Header */}
            <div className="px-4 pt-6 pb-4 sm:px-6 sm:pt-8 md:px-8 shrink-0">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4 mb-1">
                    <div>
                        {/* A job page is reached from the dashboard, the jobs list and
                            deep links, so "back" points at the jobs list rather than at
                            browser history. */}
                        {/* <BackLink to="/screenings" label="jobs" className="mb-1" /> */}
                        {/* <div className="flex items-center gap-2 mb-2 text-xs">
                            <Link to="/screenings" className="text-[#737373] hover:text-[#0F0F0F]">Screenings</Link>
                            <span className="text-[#D4D4D4]">/</span>
                            <span className="text-[#404040]">{truncate(screening.title, 40)}</span>
                        </div> */}
                        <div className="flex flex-row justify-start gap-3 items-end">
                        <h1 className="text-xl sm:text-2xl font-bold text-[#0F0F0F]">{screening.title}</h1>
                        </div>
                        {jobCounts && <JobCountsLine counts={jobCounts} />}
                    </div>
                    <div
                        data-guide="application_header_actions"
                        className="flex min-w-0 flex-wrap items-center gap-2 md:ml-auto md:justify-end"
                    >
                        {screening.jd_url &&
                            <ActionButton title="Job Desc." description="Job Desc." icon={<FileText size={12} />} compacted={sidePanelOpen} disabled={!screening} onClick={() => {
                                analytics.track(AnalyticsEvent.JD_VIEWED, { screeningId: id });
                                void viewJD();
                            }} />
                        }
                        <ActionButton title="Rubric"
                            icon={<svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1.5" y="2" width="11" height="10" rx="1.5" /><path d="M4.5 5h5M4.5 7.5h3" /></svg>} compacted={sidePanelOpen} disabled={!screening} onClick={() => {
                                analytics.track(AnalyticsEvent.RUBRIC_VIEWED, { screeningId: id });
                                setShowRubric(true);
                            }} />

                        {canWrite && <ActionButton title="Job Link"
                            icon={<Link2 size={12} />} compacted={sidePanelOpen} disabled={!screening} onClick={() => {
                                analytics.track(AnalyticsEvent.JOB_POST_STARTED, { screeningId: id });
                                setJobListingOpen(true);
                            }} />}

                        <ActionButton
                            title="Activity"
                            onClick={() => openActivity()}
                            icon={<Bell size={12} />}
                            compacted={sidePanelOpen}
                        />




                        {true && (
                            // {(candidates.length > 0 || filtersMatchedNothing) && (
                            <>
                                {/* <SourcingModal screening_id={id} onClose={()=>{}}/> */}

                                {currentTab === "Screening" && (
                                    <>
                                        {/* Rescore button */}
                                       

                                        {/* Voice round button */}
                                        <div
                                            data-guide="screening_header_actions"
                                            className="flex flex-wrap items-center gap-2 md:justify-end"
                                        >
                                            <ActionButton
                                                title="Voice round"
                                                onClick={() => navigate({ to: "/screenings/$id/voice", params: { id } })}
                                                icon={<Mic size={12} />}
                                                compacted={sidePanelOpen}
                                            />

                                            <ActionButton
                                                title="Interview round"
                                                onClick={() => navigate({ to: "/screenings/$id/interview", params: { id } })}
                                                icon={<Video size={12} />}
                                                compacted={sidePanelOpen}
                                            />

                                        </div>



                                    </>
                                )
                                }

                            </>
                        )}

                    </div>
                </div>

            </div>

            {/* ---------------- Tab Options---------------------- */}
            <div className="flex flex-row w-full px-4  sm:px-6 md:px-8 gap-2">
                {
                    sectionTabs.map((tab) => (
                        <button
                            key={tab}
                            data-guide={tab === "Screening" ? "applications_screening_tab" : undefined}
                            onClick={() => {
                                changeTab(tab);
                                if (tab === "Applications") {
                                    analytics.track(AnalyticsEvent.APPLICATION_TAB_CLICKED, { screeningId: id });
                                }
                            }}
                            className={`px-4 py-2 text-sm font-medium rounded-t-lg focus:outline-none ${currentTab === tab ? "bg-[#0F0F0F] text-white" : "bg-[#E8E5DF] text-[#404040] hover:bg-[#D4D4D4]"}`}
                        >
                            {tab}
                            {tabCount(tab) !== null && (
                                <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${currentTab === tab ? "bg-white/15 text-white" : "bg-white/70 text-[#525252]"}`}>
                                    {tabCount(tab)!.toLocaleString()}
                                </span>
                            )}
                        </button>
                    ))
                }


            </div>
            
            <div aria-hidden="true" className="mx-4 h-px shrink-0 self-stretch bg-[#E8E5DF] sm:mx-6 md:mx-8" />

            {/* ----------------------- Tabs ------------------------ */}
            <div className="flex-1 min-h-0 flex flex-col px-4 sm:px-6 md:px-8 gap-4">
                <ResumeParsingProgress key={id} screeningId={id} />
                {currentTab === "Applications" && <Applications key={id} onTabChange={changeTab} />}
                {currentTab === "Screening" && <Screening setCurrentTab={changeTab} />}
            </div>


            {/* -------------------- Modals -------------------------- */}
            {showRubric && (
                <RubricModal
                    categories={rubricCategories}
                    onClose={() => setShowRubric(false)}
                    onEdit={
                        canWrite
                            ? () => {
                                setShowRubric(false);
                                navigate({ to: "/screenings/$id/rubric", params: { id }, search: (prev) => prev });
                            }
                            : undefined
                    }
                />
            )}

            <ActivityDrawer screeningId={id} />
            <JobListingSheet screeningId={id} open={jobListingOpen} onOpenChange={setJobListingOpen} />

        </div>

    );
}
