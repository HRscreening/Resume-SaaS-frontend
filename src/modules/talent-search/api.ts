import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request, requestFormData } from "@/lib/api";
import { shouldPoll } from "./logic";
import type { Answer, ChatRequest, ChatResponse, Coverage, SearchResult, SearchSpec, TalentSearch } from "./types";

const BASE = "/api/v1/talent-search";
const POLL_MS = 3000;

export const talentSearchKeys = {
  search: (id: string) => ["talent-search", id] as const,
  results: (id: string) => ["talent-search", id, "results"] as const,
  sample: (id: string) => ["talent-search", id, "results", "sample"] as const,
  coverage: (id: string) => ["talent-search", id, "coverage"] as const,
};

export function createSearch(input: { jdText?: string; file?: File | null }): Promise<TalentSearch> {
  const form = new FormData();
  if (input.file) form.append("file", input.file);
  else form.append("jd_text", input.jdText ?? "");
  return requestFormData<TalentSearch>(BASE, form);
}

export function useSearch(id: string | undefined, pollUntil?: number) {
  return useQuery({
    queryKey: talentSearchKeys.search(id ?? ""),
    queryFn: () => request<TalentSearch>(`${BASE}/${id}`),
    enabled: !!id,
    refetchInterval: (query) => (shouldPoll(query.state.data?.status, Date.now(), pollUntil) ? POLL_MS : false),
  });
}

export function useResults(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...talentSearchKeys.results(id ?? ""), "all"],
    queryFn: () => request<SearchResult[]>(`${BASE}/${id}/results`),
    enabled: !!id && enabled,
    staleTime: 0, // a re-run replaces every row, so never serve the previous run
  });
}

// The free calibration sample only (is_sample rows).
export function useSampleResults(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: talentSearchKeys.sample(id ?? ""),
    queryFn: () => request<SearchResult[]>(`${BASE}/${id}/results?sample=true`),
    enabled: !!id && enabled,
    staleTime: 0,
  });
}

export function useCoverage(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: talentSearchKeys.coverage(id ?? ""),
    queryFn: () => request<Coverage>(`${BASE}/${id}/coverage`),
    enabled: !!id && enabled,
    staleTime: 0,
  });
}

function useSearchMutation<TVars>(id: string | undefined, fn: (vars: TVars) => Promise<TalentSearch>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (search) => qc.setQueryData(talentSearchKeys.search(id ?? search.id), search),
  });
}

export function useAnswer(id: string | undefined) {
  return useSearchMutation(id, (answers: Answer[]) =>
    request<TalentSearch>(`${BASE}/${id}/answers`, { method: "POST", body: JSON.stringify({ answers }) }),
  );
}

export function useUpdateSpec(id: string | undefined) {
  return useSearchMutation(id, (spec: SearchSpec) =>
    request<TalentSearch>(`${BASE}/${id}/spec`, { method: "PUT", body: JSON.stringify(spec) }),
  );
}

export function useStartSample(id: string | undefined) {
  return useSearchMutation<void>(id, () => request<TalentSearch>(`${BASE}/${id}/sample`, { method: "POST" }));
}

export function useSkipCalibration(id: string | undefined) {
  return useSearchMutation<void>(id, () => request<TalentSearch>(`${BASE}/${id}/skip-calibration`, { method: "POST" }));
}

// The first turn has no search yet; the reply carries the new search, which is seeded into the cache.
export function useChat(id: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ChatRequest) =>
      request<ChatResponse>(`${BASE}/chat`, { method: "POST", body: JSON.stringify({ ...body, search_id: id }) }),
    onSuccess: (data) => qc.setQueryData(talentSearchKeys.search(data.search.id), data.search),
  });
}

export function useVerdict(searchId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { resultId: string; verdict: SearchResult["verdict"]; reason?: string }) =>
      request(`${BASE}/results/${vars.resultId}/verdict`, {
        method: "POST",
        body: JSON.stringify({ verdict: vars.verdict, reason: vars.reason }),
      }),
    // verdicts_given on the search is what unlocks the full run, so it refreshes with the rows.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: talentSearchKeys.results(searchId ?? "") });
      qc.invalidateQueries({ queryKey: talentSearchKeys.search(searchId ?? "") });
    },
  });
}
