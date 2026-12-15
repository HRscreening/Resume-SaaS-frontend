import { getTier } from "@/lib/tier";
import { ArrowDown, ArrowUp, ArrowUpDown, Briefcase, Eye, Loader2, Search } from "lucide-react";
import { useEffect } from "react";
import { useInView } from "react-intersection-observer";
import type { CandidateOverview, SortField, SortRule } from "@/modules/candidateManagement/types/candidate.type";

interface CandidateRepositoryTableProps {
    candidates: CandidateOverview[];
    isLoading: boolean;
    handleSort: (field: SortField) => void;
    sortRule?: SortRule;
    handleRowClick: (candidate: CandidateOverview) => void;
    hasMore?: boolean;
    loadingMore?: boolean;
    loadMoreFailed?: boolean;
    onLoadMore?: () => void;
    compact?: boolean;
    selectedCandidateId?: string | null;
    searchValue: string;
    onSearchChange: (value: string) => void;
    totalCandidates?: number;
}

const Candidates = ({
    candidates,
    isLoading,
    handleSort,
    sortRule,
    handleRowClick,
    hasMore = false,
    loadingMore = false,
    loadMoreFailed = false,
    onLoadMore,
    compact = false,
    selectedCandidateId,
    searchValue,
    onSearchChange,
    totalCandidates,
}: CandidateRepositoryTableProps) => {
    const { ref: loadMoreRef, inView } = useInView({ threshold: 0, rootMargin: "300px" });

    useEffect(() => {
        if (!inView || !hasMore || loadingMore || loadMoreFailed) return;
        onLoadMore?.();
    }, [inView, hasMore, loadingMore, loadMoreFailed, onLoadMore]);

    return (


        <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden rounded-2xl border border-[#E8E5DF] bg-white shadow-sm">
            <div className="shrink-0 border-b border-[#E8E5DF] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                    <label className="relative block w-full min-w-0 max-w-md">
                        <span className="sr-only">Search candidates</span>
                        <Search
                            size={16}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0A0]"
                        />
                        <input
                            type="search"
                            value={searchValue}
                            onChange={(event) => onSearchChange(event.target.value)}
                            placeholder="Search candidates"
                            className="h-10 w-full rounded-xl border border-[#D4D4D4] bg-[#FAFAF8] pl-9 pr-3 text-sm text-[#0F0F0F] outline-none placeholder:text-[#A0A0A0] focus:border-[#C85A17] focus:bg-white focus:ring-2 focus:ring-[#C85A17]/10"
                        />
                    </label>
                    <span
                        aria-live="polite"
                        aria-label={`${candidates.length} candidates fetched${totalCandidates !== undefined ? ` out of ${totalCandidates} total` : ""}`}
                        className="shrink-0 whitespace-nowrap text-sm text-[#737373]"
                    >
                        <span className="font-semibold text-[#0F0F0F]">{candidates.length.toLocaleString()}</span>
                        <span> fetched</span>
                        {totalCandidates !== undefined && (
                            <>
                                {" / "}
                                <span className="font-semibold text-[#0F0F0F]">{totalCandidates.toLocaleString()}</span>
                                <span> total</span>
                            </>
                        )}
                    </span>
                </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
                <table className="w-full table-fixed text-sm">
                    {compact ? (
                        <colgroup>
                            <col className="w-[35%]" />
                            <col className="w-[26%]" />
                            <col className="w-[27%]" />
                            <col className="w-[12%]" />
                        </colgroup>
                    ) : (
                        <colgroup>
                            <col className="w-[23%]" />
                            <col className="w-[17%]" />
                            <col className="w-[16%]" />
                            <col className="w-[19%]" />
                            <col className="w-[9%]" />
                            <col className="w-[9%]" />
                            <col className="w-[7%]" />
                        </colgroup>
                    )}
                    <thead className="sticky top-0 z-10 bg-[#F5F3EE]">
                        <tr className="border-b border-[#E8E5DF] bg-[#F5F3EE]">
                            {/* Candidate Name Sortable Header */}
                            <th className="pl-4 pr-2 py-3 text-left">
                                <button
                                    onClick={() => handleSort("candidate_name")}
                                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#737373] hover:text-[#0F0F0F]"
                                >
                                    Candidate
                                    {sortRule?.field === "candidate_name" ? (
                                        sortRule.direction === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                                    ) : (
                                        <ArrowUpDown size={12} className="text-[#BDB8AE]" />
                                    )}
                                </button>
                            </th>
                            <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                                Current Role
                            </th>
                            <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                                Applied Roles
                            </th>
                            {!compact && <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                                Skills
                            </th>}
                            {/* Best Score Sortable Header */}
                            {!compact && <th className="px-3 py-3 text-center">
                                <button
                                    onClick={() => handleSort("best_score")}
                                    className="mx-auto flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#737373] hover:text-[#0F0F0F]"
                                >
                                    Best Score
                                    {sortRule?.field === "best_score" ? (
                                        sortRule.direction === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                                    ) : (
                                        <ArrowUpDown size={12} className="text-[#BDB8AE]" />
                                    )}
                                </button>
                            </th>}
                            {/* Avg Score Sortable Header */}
                            {!compact && <th className="px-3 py-3 text-center">
                                <button
                                    onClick={() => handleSort("avg_score")}
                                    className="mx-auto flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#737373] hover:text-[#0F0F0F]"
                                >
                                    Avg Score
                                    {sortRule?.field === "avg_score" ? (
                                        sortRule.direction === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                                    ) : (
                                        <ArrowUpDown size={12} className="text-[#BDB8AE]" />
                                    )}
                                </button>
                            </th>}
                            {/* Resumes Count Sortable Header */}
                            <th className="pr-4 pl-2 py-3 text-center">
                              Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">

                        {isLoading ?
                        <tr>
                            <td colSpan={compact ? 4 : 7} className="px-5 py-12 text-center text-sm text-[#737373]">
                                <span className="inline-flex items-center gap-2">
                                    <Loader2 size={16} aria-hidden="true" className="animate-spin" />
                                    Loading candidates...
                                </span>
                            </td>
                        </tr>
                        : candidates.length === 0 ? (
                            <tr>
                                <td colSpan={compact ? 4 : 7} className="px-5 py-12 text-center text-sm text-[#737373]">
                                    No candidates found matching your search and filter criteria.
                                </td>
                            </tr>
                        ) : (
                            candidates.map((candidate) =>
                                <CanidateRepositoryTableRow
                                    key={candidate.id}
                                    candidate={candidate}
                                    compact={compact}
                                    selected={candidate.id === selectedCandidateId}
                                    handleRowClick={handleRowClick}
                                />
                            )
                        )}
                    </tbody>
                </table>
                {hasMore && (
                    <div
                        ref={loadMoreRef}
                        className="flex items-center justify-center border-t border-[#E8E5DF] px-4 py-4"
                        aria-live="polite"
                    >
                        {loadingMore ? (
                            <p className="inline-flex items-center gap-2 text-sm text-[#737373]">
                                <Loader2 size={14} aria-hidden="true" className="animate-spin" />
                                Loading more candidates...
                            </p>
                        ) : loadMoreFailed ? (
                            <div className="flex items-center gap-3">
                                <p role="alert" className="text-sm text-red-600">Could not load more candidates.</p>
                                <button
                                    type="button"
                                    onClick={onLoadMore}
                                    className="text-sm font-semibold text-[#C85A17] hover:underline"
                                >
                                    Retry
                                </button>
                            </div>
                        ) : (
                            <span className="sr-only">Scroll to load more candidates</span>
                        )}
                    </div>
                )}
            </div>
        </div>


    );
};

export default Candidates;


interface CandidateRepositoryTableRowProps {
    candidate: CandidateOverview;
    compact: boolean;
    selected: boolean;
    handleRowClick: (candidate: CandidateOverview) => void;
}

function CanidateRepositoryTableRow({ candidate, compact, selected, handleRowClick }: CandidateRepositoryTableRowProps) {
    const initials = candidate.candidate_name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase();
    const bestScore = candidate.best_score || 0;
    const avgScore = candidate.avg_score || 0;
    const tier = getTier(bestScore);

    // Mock Email
    const mockEmail = candidate.candidate_name.toLowerCase().replace(/\s+/g, "") + "@example.com";

    return (
        <tr
            key={candidate.id}
            onClick={() => handleRowClick(candidate)}
            className={`group cursor-pointer transition-colors ${selected ? "bg-[#FBF1E7]" : "hover:bg-[#FAFAF8]"}`}
        >
            {/* Name / Profile Cell */}
            <td className={`pl-4 pr-2 py-3.5 align-middle transition-colors ${selected ? "bg-[#FBF1E7]" : "group-hover:bg-[#FAFAF8]"}`}>
                <div className="flex gap-3 items-center min-w-0">
                    <div className="h-9 w-9 rounded-full bg-[#FBF1E7] border border-[#F0D9C0] flex items-center justify-center shrink-0">
                        <span className="text-[12px] font-bold text-[#C85A17] leading-none">
                            {initials}
                        </span>
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#0F0F0F] truncate group-hover:text-[#C85A17] transition-colors">
                            {candidate.candidate_name}
                        </p>
                        <p className="text-[11px] text-[#737373] truncate mt-0.5">
                            {mockEmail}
                        </p>
                    </div>
                </div>
            </td>

            {/* Current Job Cell */}
            <td className="px-3 py-3.5 align-middle">
                <p className="text-xs text-[#404040] truncate flex items-center gap-1.5">
                    <Briefcase size={12} className="text-[#A0A0A0]" />
                    {candidate.candidate_current_job || <span className="text-[#D4D4D4] italic">None</span>}
                </p>
            </td>

            {/* Applied Roles Cell */}
            <td className="px-3 py-3.5 align-middle">
                <div className="flex flex-wrap gap-1 max-w-full">
                    {(candidate.applied_roles ?? []).slice(0, 1).map((role) => (
                        <span
                            key={role}
                            className="inline-flex items-center h-5.5 px-2 rounded-full text-[10px] font-semibold bg-[#FBF1E7] text-[#C85A17] border border-[#F0D9C0] truncate max-w-full"
                            title={role}
                        >
                            {role}
                        </span>
                    ))}
                    {(candidate.applied_roles?.length ?? 0) > 1 && (
                        <span
                            className="inline-flex items-center h-5.5 px-1.5 rounded-full text-[10px] font-semibold bg-[#F5F3EE] text-[#737373] border border-[#E8E5DF]"
                            title={(candidate.applied_roles ?? []).slice(1).join(", ")}
                        >
                            +{(candidate.applied_roles?.length ?? 1) - 1} more
                        </span>
                    )}
                </div>
            </td>

            {/* Skills Cell */}
            {!compact && <td className="px-3 py-3.5 align-middle">
                <div className="flex flex-wrap gap-1 max-w-full">
                    {candidate.skills?.slice(0, 3).map((skill) => (
                        <span
                            key={skill}
                            className="inline-flex items-center h-5.5 px-2 rounded-md text-[10px] font-medium bg-[#F5F3EE] text-[#404040] whitespace-nowrap"
                        >
                            {skill}
                        </span>
                    ))}
                    {candidate.skills && candidate.skills.length > 3 && (
                        <span className="inline-flex items-center h-5.5 px-1.5 rounded-md text-[10px] font-semibold bg-[#0F0F0F] text-white">
                            +{candidate.skills.length - 3}
                        </span>
                    )}
                </div>
            </td>}

            {/* Best Score Cell */}
            {!compact && <td className="px-3 py-3.5 text-center align-middle">
                <div className="flex flex-col items-center gap-1">
                    <span className="text-sm font-bold text-[#0F0F0F] leading-none">
                        {Math.round(bestScore)}
                    </span>
                    <span
                        className="inline-flex items-center gap-1 text-[9px] font-semibold"
                        style={{ color: tier.dot }}
                    >
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: tier.dot }} />
                        {tier.label}
                    </span>
                </div>
            </td>}

            {/* Avg Score Cell */}
            {!compact && <td className="px-3 py-3.5 text-center align-middle">
                <div className="flex flex-col items-center gap-1">
                    <span className="text-sm font-bold text-[#404040] leading-none">
                        {avgScore?.toFixed(1)}
                    </span>
                    <div className="w-12 h-1 bg-[#E8E5DF] rounded-full overflow-hidden">
                        <div
                            className="h-full rounded-full bg-[#737373]"
                            style={{ width: `${avgScore}%` }}
                        />
                    </div>
                </div>
            </td>}

            {/* View candidate */}
            <td className="pr-4 pl-2 py-3.5 text-center align-middle" onClick={(event) => event.stopPropagation()}>
                <button
                    type="button"
                    title="View candidate"
                    aria-label={`View ${candidate.candidate_name}`}
                    onClick={() => handleRowClick(candidate)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#737373] transition-colors hover:bg-[#F0EDE8] hover:text-[#C85A17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A17]"
                >
                    <Eye size={17} />
                </button>
            </td>
        </tr>
    );
}
