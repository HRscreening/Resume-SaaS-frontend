import type { ApplicationsSearchParams } from "@/modules/screening/types/searchSchema";
import { getApplications, type GetApplicationsResponseType } from "./getApplications";
import { collectApplicationPages } from "./collectApplicationPages";

export interface ApplicationIdsResponse {
    ids: string[];
    truncated: boolean;
    pages: GetApplicationsResponseType[];
    pageParams: (string | null)[];
}

/** Iterate the same search used by the table to preserve semantic matches. */
export async function getApplicationIds(
    screeningId: string,
    params: ApplicationsSearchParams,
): Promise<ApplicationIdsResponse> {
    const { pages, pageParams } = await collectApplicationPages(cursor =>
        getApplications({ screening_id: screeningId, params, cursor, limit: 30 }),
    );
    const ids = [...new Set(pages.flatMap(page => page.items.map(item => item.application_id)))];
    return { ids, truncated: false, pages, pageParams };
}
