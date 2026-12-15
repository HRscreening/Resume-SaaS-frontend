import { request } from "@/lib/api";
import { toRequestParams } from "@/modules/candidateManagement/utils/queryHelper";
import type { CandidateOverview, CandidateRepositoryQueryParams } from "@/modules/candidateManagement/types/candidate.type";

export interface CandidateRepositoryPage {
  items: CandidateOverview[];
  next_cursor: string | null;
  has_more: boolean;
  total_candidates: number;
}

export async function getCandidatesFromRepository(
  params: CandidateRepositoryQueryParams,
  cursor: string | null = null,
): Promise<CandidateRepositoryPage> {
  const query = toRequestParams(params, cursor);

  const response = await request<CandidateRepositoryPage>(`/api/v1/candidates/?${query.toString()}`, {
    method: "GET",
  });
  if (
    !response ||
    !Array.isArray(response.items) ||
    (response.next_cursor !== null && typeof response.next_cursor !== "string") ||
    typeof response.has_more !== "boolean" ||
    typeof response.total_candidates !== "number"
  ) {
    throw new Error("Unexpected candidate list response");
  }
  return response;
}
