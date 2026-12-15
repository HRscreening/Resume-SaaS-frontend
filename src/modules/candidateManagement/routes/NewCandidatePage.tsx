import { useCallback, useEffect } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCandidateRepositoryQuery } from '@/modules/candidateManagement/hooks/useCandidateRepository'
import type { CandidateOverview } from '@/modules/candidateManagement/types/candidate.type';
import CandidatesTable from '@/modules/candidateManagement/components/candidateRepositoryTable';
import type { SortRule, SortField } from '@/modules/candidateManagement/types/candidate.type';
import CandidateAnalysisSheet from '@/modules/candidateManagement/components/CandidateAnalysisSheet';
// import applications from '@/';

const NewCandidatePage = () => {

    const navigate = useNavigate();
    const rawSearch = useSearch({ strict: false }) as Record<string, unknown>;
    const {
        query,
        searchInput,
        setSearch,
        setMatch,
        setStage,
        setSort,
        setPage,
        clearAll,
        fetchNextPage,
        state,
    } = useCandidateRepositoryQuery()
    const {
        data,
        error,
        isError,
        isLoading,
        isFetchingNextPage,
        isFetchNextPageError,
        hasNextPage,
    } = query
    const candidatesById = new Map<string, CandidateOverview>();
    for (const candidate of data?.pages.flatMap((page) => page.items) ?? []) {
        if (!candidatesById.has(candidate.id)) candidatesById.set(candidate.id, candidate);
    }
    const candidates = Array.from(candidatesById.values());
    const totalCandidates = data?.pages[0]?.total_candidates
    const selectedCandidateId = typeof rawSearch.candidateId === "string" ? rawSearch.candidateId : null;
    const selectedCandidate = candidates.find((candidate) => candidate.id === selectedCandidateId) ?? null;
    const restoringPages = !isFetchNextPageError &&
        (data?.pages.length ?? 0) < state.page &&
        hasNextPage === true;

    const sortRule = state.sort?.[0] as SortRule | undefined

    useEffect(() => {
        if (!restoringPages || isFetchingNextPage || isFetchNextPageError) return;
        void fetchNextPage();
    }, [fetchNextPage, isFetchNextPageError, isFetchingNextPage, restoringPages]);

    if (isError && !data) {
        return <div role="alert">{error instanceof Error ? error.message : "Error loading candidates."}</div>;
    }

    const handleRowClick = (candidate: CandidateOverview) => {
        navigate({
            to: "/candidates",
            search: (previous) => ({ ...previous, candidateId: candidate.id }),
        });
    }

    const closeCandidate = () => {
        navigate({
            to: "/candidates",
            search: (previous) => ({ ...previous, candidateId: undefined }),
            replace: true,
        });
    };

    const loadMore = useCallback(async () => {
        const result = await fetchNextPage();
        if (result && !result.isFetchNextPageError) {
            setPage(Math.max(state.page, result.data?.pages.length ?? state.page));
        }
    }, [fetchNextPage, setPage, state.page]);

    const handleSort = (field: SortField) => {
        setSort([{ field, direction: state.sort?.[0]?.direction === "asc" ? "desc" : "asc" }]);
    }


    return (
        <div className={`py-8 px-6 transition-[margin] duration-200 ease-out ${selectedCandidate ? "md:mr-150" : ""}`}>
            <CandidatesTable candidates={candidates ?? []} isLoading={isLoading} handleRowClick={handleRowClick}
                handleSort={handleSort} sortRule={sortRule}
                hasMore={hasNextPage}
                loadingMore={isFetchingNextPage || restoringPages}
                loadMoreFailed={isFetchNextPageError}
                onLoadMore={loadMore}
                compact={!!selectedCandidate}
                selectedCandidateId={selectedCandidate?.id}
                searchValue={searchInput}
                onSearchChange={setSearch}
                totalCandidates={totalCandidates}
            />
            <CandidateAnalysisSheet
                candidate={selectedCandidate}
                isOpen={!!selectedCandidate}
                onClose={closeCandidate}
            />
        </div>
    )
}

export default NewCandidatePage
