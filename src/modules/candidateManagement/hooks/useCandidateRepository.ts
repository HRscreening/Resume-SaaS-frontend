import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { getCandidatesFromRepository} from "@/modules/candidateManagement/apis/CandidateRepository";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  DEFAULT_QUERY_STATE,
  decodeQueryState,
  encodeQueryState,
} from "@/modules/candidateManagement/utils/queryHelper";
import type {CandidateRepositoryQueryParams,SortRule} from "@/modules/candidateManagement/types/candidate.type";
import type {MatchTierId} from "@/types";

const SEARCH_DEBOUNCE_MS = 350;

interface UseCandidateRepositoryQueryOptions {
  pageSize?: number;
  // When true, polls the results endpoint until the parent says batch is done.
  // Mirrors the previous behavior in ScreeningDetail.
  pollWhileProcessing?: boolean;
}

export function useCandidateRepositoryQuery( options: UseCandidateRepositoryQueryOptions = {}) {
  const { pageSize = 30 } = options;

  const navigate = useNavigate();
  const rawSearch = useSearch({ strict: false }) as Record<string, unknown>;

  // URL is the source of truth for filters/sort/page. Decode lazily — the
  // decoded value is referentially stable across renders that don't change
  // the URL, so downstream memoisation keeps working.
  const urlState = useMemo<CandidateRepositoryQueryParams>(() => {
    const decoded = decodeQueryState(rawSearch);
    return { ...decoded, page_size: pageSize };
  }, [rawSearch, pageSize]);

  // Local search-input state — typed-into immediately for snappy UX, but
  // only flushed into the URL after the debounce. Initial value comes from
  // the URL so refreshes / shares restore the typed text.
  const [searchInput, setSearchInput] = useState(urlState.search);
  const debouncedSearch = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS);

  // Effective query state combines URL-derived state with the debounced
  // search input. We never write the raw `searchInput` into the URL — only
  // the debounced value, via the effect below.
  const state = useMemo<CandidateRepositoryQueryParams>(() => {
    if (debouncedSearch === urlState.search) return urlState;
    return { ...urlState, search: debouncedSearch, page: 1 };
  }, [urlState, debouncedSearch]);

  // Push debounced search to URL whenever it diverges. Other setters write
  // synchronously through pushState() below.
  useEffect(() => {
    if (debouncedSearch === urlState.search) return;
    pushState({ ...urlState, search: debouncedSearch, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const requestState = state;

  const query = useInfiniteQuery({
    queryKey: ["CandidateRepository", { ...requestState, page: 1 }],
    queryFn: ({ pageParam }) =>
      getCandidatesFromRepository(requestState, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.has_more === true && lastPage.next_cursor !== null && lastPage.next_cursor.length > 0
        ? lastPage.next_cursor
        : undefined,
  });
  const nextPageRequestInFlight = useRef(false);
  const fetchNextPageGuarded = useCallback(async () => {
    if (!query.hasNextPage || nextPageRequestInFlight.current) return null;
    nextPageRequestInFlight.current = true;
    try {
      return await query.fetchNextPage({ cancelRefetch: false });
    } finally {
      nextPageRequestInFlight.current = false;
    }
  }, [query.fetchNextPage, query.hasNextPage]);

  function pushState(next: CandidateRepositoryQueryParams) {
    navigate({
      to: "/candidates",
      search: encodeQueryState(next) as never,
      replace: true,
    });
  }

  // Setters — each one resets to page 1 when filter criteria change so the
  // user isn't left on page 5 of a result set that only has 2 pages.
  const setSearch = useCallback((s: string) => setSearchInput(s), []);
  const setStage = useCallback((stage: string[]) => pushState({ ...urlState, stage, page: 1 }), [urlState]);
  const setMatch = useCallback((match: MatchTierId[]) => pushState({ ...urlState, match, page: 1 }), [urlState]);
  const setSort = useCallback((sort: SortRule[]) => pushState({ ...urlState, sort, page: 1 }), [urlState]);
  const setPage = useCallback((page: number) => {
    const nextSearch = encodeQueryState({ ...urlState, page });
    if (typeof rawSearch.candidateId === "string") {
      nextSearch.candidateId = rawSearch.candidateId;
    }
    navigate({
      to: "/candidates",
      search: nextSearch as never,
      replace: true,
    });
  }, [navigate, rawSearch.candidateId, urlState]);
  const clearAll = useCallback(() => {
    setSearchInput("");
    pushState({ ...DEFAULT_QUERY_STATE, page_size: pageSize });
  }, [pageSize]);

  return {
    state,
    searchInput,
    setSearch,
    setStage,
    setMatch,
    setSort,
    setPage,
    clearAll,
    fetchNextPage: fetchNextPageGuarded,
    // Surface the underlying query for parent components that need
    // loading/data signals alongside the URL-state setters.
    query,
  };
}
