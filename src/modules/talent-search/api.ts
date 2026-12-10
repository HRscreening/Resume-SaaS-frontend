import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { API_BASE, ApiError, getAuthHeader, request, requestFormData } from "@/lib/api";
import { shouldPoll } from "./logic";
import { EMPTY_FILTERS, keepForSameSearch, resultQuery, type Metrics, type ResultFilters } from "./metrics";
import { applyInChunks, applyStatus } from "./pool";
import { applyVerdict, verdictCountChange } from "./verdictCache";
import type { Answer, ChatRequest, ChatResponse, Coverage, ManualPoolStatus, OutreachPreview, OutreachStatus, OutreachStep, PoolEntry, RevealedContact, SearchListItem, SearchResult, SearchSpec, StartSequenceResult, TalentSearch, TalentSettings } from "./types";

const BASE = "/api/v1/talent-search";
const POLL_MS = 3000;

export const talentSearchKeys = {
  list: ["talent-search", "list"] as const,
  search: (id: string) => ["talent-search", id] as const,
  results: (id: string) => ["talent-search", id, "results"] as const,
  sample: (id: string) => ["talent-search", id, "results", "sample"] as const,
  coverage: (id: string) => ["talent-search", id, "coverage"] as const,
  settings: ["talent-search", "settings"] as const,
  pool: (screeningId: string) => ["talent-search", "pool", screeningId] as const,
};

// A new or changed search must show in the recent-searches list at once.
export function cacheChatSearch(qc: Pick<QueryClient, "setQueryData" | "invalidateQueries">, search: TalentSearch) {
  qc.setQueryData(talentSearchKeys.search(search.id), search);
  qc.invalidateQueries({ queryKey: talentSearchKeys.list });
}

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
    refetchInterval: (query) => {
      const data = query.state.data;
      return shouldPoll(data?.status, Date.now(), pollUntil, data?.updated_at) ? POLL_MS : false;
    },
  });
}

export function useResults(id: string | undefined, enabled: boolean, filters: ResultFilters = EMPTY_FILTERS) {
  const query = resultQuery(filters).toString();
  return useQuery({
    queryKey: [...talentSearchKeys.results(id ?? ""), "all", query],
    queryFn: () => request<SearchResult[]>(`${BASE}/${id}/results${query ? `?${query}` : ""}`),
    enabled: !!id && enabled,
    staleTime: 0, // a re-run replaces every row, so never serve the previous run
    placeholderData: (prev, prevQuery) => keepForSameSearch(id, prev, prevQuery?.queryKey), // keep the table on screen while a filter change refetches
  });
}

export function useMetrics(range: { start: string; end: string }, provider: string) {
  const q = new URLSearchParams(range);
  if (provider) q.set("provider", provider);
  return useQuery({
    queryKey: ["talent-search", "metrics", range.start, range.end, provider] as const,
    queryFn: () => request<Metrics>(`${BASE}/metrics?${q.toString()}`),
    staleTime: 60_000,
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
    onSuccess: (data) => cacheChatSearch(qc, data.search),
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
    // The click shows at once (each request is a few database round trips); the server's
    // answer then replaces the guess, and a failure puts the previous rows back.
    onMutate: async (vars) => {
      const sampleKey = talentSearchKeys.sample(searchId ?? "");
      const searchKey = talentSearchKeys.search(searchId ?? "");
      await qc.cancelQueries({ queryKey: sampleKey });
      const rows = qc.getQueryData<SearchResult[]>(sampleKey);
      const search = qc.getQueryData<TalentSearch>(searchKey);
      if (rows) {
        const before = rows.find((r) => r.id === vars.resultId)?.verdict;
        qc.setQueryData(sampleKey, applyVerdict(rows, vars.resultId, vars.verdict, vars.reason));
        if (search) {
          qc.setQueryData(searchKey, { ...search, verdicts_given: search.verdicts_given + verdictCountChange(before, vars.verdict) });
        }
      }
      return { sampleKey, rows, searchKey, search };
    },
    onError: (_error, _vars, context) => {
      if (context?.rows) qc.setQueryData(context.sampleKey, context.rows);
      if (context?.search) qc.setQueryData(context.searchKey, context.search);
    },
    // verdicts_given on the search is what unlocks the full run, so it refreshes with the rows.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: talentSearchKeys.results(searchId ?? "") });
      qc.invalidateQueries({ queryKey: talentSearchKeys.search(searchId ?? "") });
    },
  });
}

export function useRunSearch(id: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    // No screeningId: the server creates the job from the search's approved JD.
    mutationFn: (vars: { screeningId?: string; targetCount: number }) =>
      request<TalentSearch>(`${BASE}/${id}/run`, {
        method: "POST",
        body: JSON.stringify({ screening_id: vars.screeningId || null, target_count: vars.targetCount }),
      }),
    onSuccess: (search) => {
      qc.setQueryData(talentSearchKeys.search(id ?? search.id), search);
      qc.invalidateQueries({ queryKey: ["screenings"] }); // a job may have just been created
    },
  });
}

export function usePool(screeningId: string | undefined) {
  return useQuery({
    queryKey: talentSearchKeys.pool(screeningId ?? ""),
    queryFn: () => request<PoolEntry[]>(`${BASE}/pool?screening_id=${encodeURIComponent(screeningId ?? "")}`),
    enabled: !!screeningId,
    staleTime: 0,
  });
}

// Optimistic: the cache moves the card at once and is restored if the server refuses.
export function useSetPoolStatus(screeningId: string | undefined) {
  const qc = useQueryClient();
  const key = talentSearchKeys.pool(screeningId ?? "");
  return useMutation({
    mutationFn: (vars: { entryId: string; status: ManualPoolStatus }) =>
      request<PoolEntry>(`${BASE}/pool/${vars.entryId}`, { method: "PATCH", body: JSON.stringify({ status: vars.status }) }),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<PoolEntry[]>(key);
      if (previous) qc.setQueryData<PoolEntry[]>(key, applyStatus(previous, [vars.entryId], vars.status));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) qc.setQueryData(key, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useBulkPoolStatus(screeningId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { entryIds: string[]; status: ManualPoolStatus }) =>
      applyInChunks(vars.entryIds, (part) =>
        request<{ updated: number }>(`${BASE}/pool/status`, {
          method: "POST",
          body: JSON.stringify({ entry_ids: part, status: vars.status }),
        })),
    onSettled: () => qc.invalidateQueries({ queryKey: talentSearchKeys.pool(screeningId ?? "") }),
  });
}

export function useOutreachPreview() {
  return useMutation({
    mutationFn: (vars: { screening_id: string; pool_entry_id: string; steps: OutreachStep[] | null }) =>
      request<OutreachPreview>(`${BASE}/outreach/preview`, { method: "POST", body: JSON.stringify(vars) }),
  });
}

export function useStartSequence(screeningId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { pool_entry_ids: string[]; oauth_connection_id: string; steps: OutreachStep[] }) =>
      request<StartSequenceResult>(`${BASE}/outreach/sequences`, {
        method: "POST",
        body: JSON.stringify({ ...vars, screening_id: screeningId }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: talentSearchKeys.pool(screeningId ?? "") }),
  });
}

export function useStopSequence(screeningId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (enrollmentId: string) =>
      request<OutreachStatus>(`${BASE}/outreach/sequences/${enrollmentId}/stop`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: talentSearchKeys.pool(screeningId ?? "") }),
  });
}

function revealRequest(prospectId: string) {
  return request<RevealedContact>(`${BASE}/prospects/${prospectId}/reveal`, { method: "POST" });
}

export interface BulkRevealResult {
  total: number;
  found: number;
  no_data: number;
  failed: number;
  failure: string | null;
}

// Bulk reveal runs on the server: one request reveals up to MAX_BULK_REVEAL people in turn.
export function useBulkReveal() {
  return useMutation({
    gcTime: 0,
    mutationFn: (prospectIds: string[]) =>
      request<BulkRevealResult>(`${BASE}/prospects/reveal`, { method: "POST", body: JSON.stringify({ prospect_ids: prospectIds }) }),
  });
}

// The contact is returned to the caller only; it is never written to the query cache,
// and gcTime 0 drops it from the mutation cache as soon as the drawer unmounts.
export function useReveal() {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: revealRequest,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["talent-search"] }),
  });
}

// A hand-typed email (none found, or the found one is wrong). Free; the result goes to the caller only.
export function useSetContactEmail() {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ prospectId, email }: { prospectId: string; email: string }) =>
      request<RevealedContact>(`${BASE}/prospects/${prospectId}/email`, { method: "PUT", body: JSON.stringify({ email }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["talent-search"] }),
  });
}

export const FORGET_REASON = "user_request";

export function useDeleteProspect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (prospectId: string) =>
      request<void>(`${BASE}/prospects/${prospectId}`, { method: "DELETE", body: JSON.stringify({ reason: FORGET_REASON }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["talent-search"] }),
  });
}

export function useTalentSettings(enabled = true) {
  return useQuery({
    queryKey: talentSearchKeys.settings,
    queryFn: () => request<TalentSettings>(`${BASE}/settings`),
    enabled,
  });
}

// Photos are stripped by the API, so every cached results and pool response is refetched.
export function useSetHidePhotos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hidePhotos: boolean) =>
      request<TalentSettings>(`${BASE}/settings`, { method: "PUT", body: JSON.stringify({ hide_photos: hidePhotos }) }),
    onSuccess: (data) => {
      qc.setQueryData(talentSearchKeys.settings, data);
      qc.invalidateQueries({ queryKey: ["talent-search"] });
    },
  });
}

export function useSearches() {
  return useQuery({
    queryKey: talentSearchKeys.list,
    queryFn: () => request<SearchListItem[]>(`${BASE}?limit=20`),
  });
}

function useJdMutation<TVars>(id: string, fn: (vars: TVars) => Promise<TalentSearch>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (search) => {
      qc.setQueryData(talentSearchKeys.search(id), search);
      qc.invalidateQueries({ queryKey: talentSearchKeys.search(id) });
      qc.invalidateQueries({ queryKey: talentSearchKeys.list });
    },
  });
}

export function useApprove(id: string) {
  return useJdMutation<void>(id, () => request<TalentSearch>(`${BASE}/${id}/approve`, { method: "POST" }));
}

export function useEditJd(id: string) {
  return useJdMutation(id, (text: string) =>
    request<TalentSearch>(`${BASE}/${id}/jd`, { method: "PUT", body: JSON.stringify({ text }) }),
  );
}

export function useUndoJd(id: string) {
  return useJdMutation<void>(id, () => request<TalentSearch>(`${BASE}/${id}/jd/undo`, { method: "POST" }));
}

export function filenameFromDisposition(header: string | null): string {
  const match = header?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  if (!match) return "job-description.pdf";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

// A plain link cannot carry the bearer token, so the PDF is fetched and handed back as a blob.
export async function downloadJdPdf(id: string): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(`${API_BASE}${BASE}/${id}/jd.pdf`, { headers: await getAuthHeader() });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof (body as { detail?: unknown }).detail === "string" ? (body as { detail: string }).detail : `HTTP ${res.status}`;
    throw new ApiError(res.status, detail);
  }
  return { blob: await res.blob(), filename: filenameFromDisposition(res.headers.get("content-disposition")) };
}
