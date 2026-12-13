import { request } from "@/lib/api";
import type { ApplicationsSearchParams } from "@/modules/screening/types/searchSchema";
import { buildApplicationFiltersBody } from "@/modules/screening/utils/queryEncoding";

export interface ApplicationIdsResponse {
    ids: string[];
    /** True when the job has more matches than one select-all returns. */
    truncated: boolean;
}

/** Every application matching the filters, not just the rows loaded so far. */
export const getApplicationIds = async (
    screeningId: string,
    params: ApplicationsSearchParams,
): Promise<ApplicationIdsResponse> =>
    request(`/api/v1/screenings/${screeningId}/get-application-ids`, {
        method: "POST",
        body: JSON.stringify(buildApplicationFiltersBody(params)),
    }) as Promise<ApplicationIdsResponse>;
