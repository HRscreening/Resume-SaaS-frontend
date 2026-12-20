import { useState, useEffect, useRef } from "react";
import { useInView } from "react-intersection-observer";
import type { Application } from "@/modules/screening/types/application.type";
import CandidateRow from "@/modules/screening/components/Application/application_row";
import { useSelectedApplications } from "@/modules/screening/hooks/application/custom/useSelectedApplication";
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import { toast } from "sonner";
import { type ApplicationsSearchParams, applicationSearchSchema } from "@/modules/screening/types/searchSchema"
import { useApplicationActions } from "@/modules/screening/hooks/application/custom/useApplicationActions";
import { useAccount } from "@/hooks/useAccount";
import { useQueryClient } from '@tanstack/react-query';
import { ApplicationQueryKeys } from '@/modules/shared/queryKeys/screeningQueryKeys';
import { getApplicationIds } from "@/modules/screening/apis/getApplicationIds";

interface ApplicationTableProps {
    screeningId: string;
    candidates: Application[];
    selectable?: boolean;
    loading: boolean;
    backgGroundFetching?: boolean;
    onLoadMore?: () => Promise<unknown>;
    hasMore?: boolean;
    loadingMore?: boolean;
}

export function ApplicationTable({
    screeningId,
    candidates,
    selectable = true,
    backgGroundFetching = false,
    loading,
    hasMore,
    loadingMore,
    onLoadMore,
}: ApplicationTableProps) {

    const { canWrite } = useAccount();
    const { search,setAppId,setInfoTab } = useScreeningDetailsNavigation();
    // Derive compact from URL params alone so the table layout is stable on
    // page reload — even before candidate data has loaded.
    const compact = !!search.appId;

    const applicationSearchParams: ApplicationsSearchParams = applicationSearchSchema.parse(search);
    const { menuOptions, getRowStatus, targetCandidate,isAddNoteDialogOpen,clearDialogs } = useApplicationActions({ screeningId, applicationSearchParams });
    // Per-row "..." menu mixes read items (Resume download) with write items
    // wired to live mutations (Archive/Unarchive/Delete). A viewer only gets
    // the read items.
    const WRITE_MENU_LABELS = new Set(["Archive", "Unarchive", "Delete", "Restore"]);
    const MenuOptions = canWrite ? menuOptions : menuOptions.filter((o) => !WRITE_MENU_LABELS.has(o.label));

    
    const isPending  = loading || backgGroundFetching;


    const { ref: loadMoreRef, inView } = useInView({ threshold: 0, rootMargin: "300px", });
    const { selectedApplications, togglePageSelection,toggleSelection } = useSelectedApplications();


    useEffect(() => {
        if (!inView) return;
        if (!hasMore) return;
        if (loadingMore) return;
        onLoadMore?.();
    }, [inView, hasMore, loadingMore, onLoadMore]);



    const applicationsSelected = selectedApplications.size > 0;

    const visibleIds = candidates.map(c => c.id);

    const allVisibleSelected =
        visibleIds.length > 0 &&
        visibleIds.every(id => selectedApplications.has(id));

    const someVisibleSelected =
        visibleIds.some(id => selectedApplications.has(id)) &&
        !allVisibleSelected;

    const [selectingAll, setSelectingAll] = useState(false);
    const queryClient = useQueryClient();
    const requestSignature = JSON.stringify([screeningId, applicationSearchParams]);
    const currentSignature = useRef(requestSignature);
    currentSignature.current = requestSignature;

    // Rows load 30 at a time as you scroll, so the header checkbox asks the
    // server for every matching id instead of selecting only the loaded rows.
    const toggleAll = async () => {
        const select = !allVisibleSelected;
        if (!hasMore) {
            togglePageSelection(visibleIds, select);
            return;
        }
        setSelectingAll(true);
        try {
            const { ids, truncated, pages, pageParams } = await getApplicationIds(screeningId, applicationSearchParams);
            if (currentSignature.current !== requestSignature) return;
            const queryKey = ApplicationQueryKeys.getApplications(screeningId, applicationSearchParams);
            await queryClient.cancelQueries({ queryKey, exact: true });
            if (currentSignature.current !== requestSignature) return;
            queryClient.setQueryData(queryKey, { pages, pageParams });
            togglePageSelection([...ids, ...visibleIds], select);
            if (select && truncated) {
                toast.info(`Selected the first ${ids.length.toLocaleString()} applications.`);
            }
        } catch {
            toast.error("Couldn't select all applications. Try again.");
        } finally {
            setSelectingAll(false);
        }
    };



    return (
        <div className="space-y-4 mb-7">
            {/* Table */}
            {/* <div className="rounded-2xl border border-[#E8E5DF] bg-white overflow-hidden">
                <div className="overflow-x-auto"> */}
            <div className="rounded-2xl border border-[#E8E5DF] bg-white overflow-hidden">
                <div className="max-h-[65vh] overflow-y-auto overflow-x-auto">
                    <table className="w-full text-sm table-fixed">
                        <colgroup>
                          
                            <col className="w-8 px-5" />
                            <col className={compact ? "w-1/2" : "w-44 sm:w-48"} />
                            <col className={compact ? "w-1/2" : "w-40"} />
                            <col className="w-24" />
                            {!compact && <col className="w-44" />}
                            {!compact && <col className="w-36" />}
                            {!compact && <col className="w-28" />}
                        </colgroup>

                        <thead className="sticky top-0 z-20 bg-[#F5F3EE]">
                            <tr className="border-b border-[#E8E5DF] bg-[#F5F3EE]">

                        

                                <th className="w-10 px-3 py-2.5 bg-[#F5F3EE]">
                                    { (
                                        <input
                                            type="checkbox"
                                            aria-label={
                                                allVisibleSelected
                                                    ? "Deselect all applications"
                                                    : "Select all applications"
                                            }
                                            checked={allVisibleSelected}
                                            disabled={selectingAll}
                                            aria-busy={selectingAll}
                                            ref={(el) => {
                                                if (el) el.indeterminate = someVisibleSelected;
                                            }}
                                            onChange={() => void toggleAll()}
                                            className="h-3.5 w-3.5 cursor-pointer accent-[#000000] disabled:cursor-wait disabled:opacity-50"
                                        />
                                    )}
                                </th>

                                <th className="pl-3 pr-2 py-2.5 text-left text-[11px] font-semibold text-[#737373] uppercase tracking-wide sticky left-0 z-10 bg-[#F5F3EE]">
                                    Candidate
                                </th>

                                <th className="px-2 py-2.5 text-left text-[11px] font-semibold text-[#737373] uppercase tracking-wide">
                                    Current Role
                                </th>
                                <th className="px-2 py-2.5 text-center text-[11px] font-semibold text-[#737373] uppercase tracking-wide">
                                    <span className="block">Experience</span>
                                    <span className="block font-normal text-[10px] text-[#BDB8AE] normal-case tracking-normal">(yrs)</span>
                                </th>

                                {!compact && (
                                    <th className="px-2 py-2.5 text-left text-[11px] font-semibold text-[#737373] uppercase tracking-wide">
                                        Education
                                    </th>
                                )}

                                {!compact && (
                                    <th className="px-9 py-2.5 text-left text-[11px] font-semibold text-[#737373] uppercase tracking-wide">
                                        Skills
                                    </th>
                                )}

                                {!compact && (
                                    <th className="px-2 py-2.5 text-center text-[11px] font-semibold text-[#737373] uppercase tracking-wide">
                                        Actions
                                    </th>
                                )}
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-[#E8E5DF]">
                            {loading || (candidates.length == 0 && backgGroundFetching) ? (
                                Array.from({ length: 10 }).map((_, i) => (
                                    <ApplicationSkeletonRow
                                        key={`sk-${i}`}
                                        selectable={selectable}
                                        compact={compact}
                                    />
                                ))
                            ) : candidates.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={compact ? 4 : 7}
                                        className="px-5 py-10 text-center text-sm text-[#737373]"
                                    >
                                        No candidates found.
                                    </td>
                                </tr>
                            ) : candidates.map((c) => (
                                <CandidateRow
                                    key={c.id}
                                    screening_id={screeningId}
                                    candidate={c}
                                    compact={compact}
                                    selectable={selectable}
                                    isOpen={search.appId === c.id}
                                    selected={selectedApplications.has(c.id)}
                                    toggleSelection={toggleSelection}
                                    isPending={isPending}
                                    setAppId={setAppId}
                                    MenuOptions={MenuOptions}
                                    processingStatus={getRowStatus(c.id)}
                                    onViwAllNotes={(resumeId:string)=>{
                                        setAppId(resumeId);
                                        setInfoTab("note");
                                    }}
                                />
                            ))}
                        </tbody>
                    </table>

                    {hasMore && (
                        <div ref={loadMoreRef} className="w-full">
                            <div className="w-full flex items-center justify-center gap-3 py-8 text-sm text-muted-foreground">
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#C85A17] border-t-transparent" />
                                <span>Loading more applications...</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>



        </div>
    );
}






















function ApplicationSkeletonRow({
    selectable,
    compact,
}: {
    selectable: boolean;
    compact: boolean;
}) {
    return (
        <tr className="animate-pulse">
            {selectable && (
                <td className="px-3 py-3 align-middle bg-white">
                    <div className="h-4 w-4 rounded bg-[#E8E5DF]" />
                </td>
            )}

            <td className="pl-3 pr-2 py-3 align-middle sticky left-0 z-1 bg-white">
                <div className="flex gap-2 items-center">
                    <div className="h-8 w-8 rounded-full bg-[#E8E5DF] shrink-0" />
                    <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-32 rounded bg-[#E8E5DF]" />
                        <div className="h-2.5 w-24 rounded bg-[#F0EDE8]" />
                    </div>
                </div>
            </td>

            <td className="px-2 py-3 align-middle">
                <div className="h-3 w-20 rounded bg-[#E8E5DF]" />
            </td>

            <td className="px-2 py-3 align-middle">
                <div className="flex flex-col items-center gap-1.5">
                    <div className="h-3.5 w-6 rounded bg-[#E8E5DF]" />
                </div>
            </td>

            {!compact && (
                <td className="px-2 py-3 align-middle">
                    <div className="h-3 w-24 rounded bg-[#E8E5DF]" />
                </td>
            )}

            {!compact && (
                <td className="px-2 py-3 align-middle">
                    <div className="flex justify-center gap-1">
                        <div className="h-5 w-12 rounded-full bg-[#F0EDE8]" />
                        <div className="h-5 w-12 rounded-full bg-[#F0EDE8]" />
                    </div>
                </td>
            )}

            <td className="px-2 py-3 align-middle">
                <div className="h-5 w-5 rounded bg-[#F0EDE8] mx-auto" />
            </td>
        </tr>
    );
}
