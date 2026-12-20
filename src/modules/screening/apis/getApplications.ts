import { request } from "@/lib/api";
import type { Application, ApplicationIdentity } from "@/modules/screening/types/application.type";
import type { PaginatedResults } from "@/modules/screening/types/screening.type";
import type { ApplicationsSearchParams } from "@/modules/screening/types/searchSchema";
import { buildApplicationQuery, buildApplicationSearchBody } from "@/modules/screening/utils/queryEncoding";

type GetApplicationsRequestParams = {
    screening_id?: string;
    params: ApplicationsSearchParams;
    cursor: string | null;
    limit?: number;
    signal?: AbortSignal;
}

export type GetApplicationsResponseType = PaginatedResults<Application & ApplicationIdentity>;


export const getApplications = async ({
    screening_id,
    params,
    cursor,
    limit = 30,
    signal,
}: GetApplicationsRequestParams): Promise<GetApplicationsResponseType> => {
    const qs = buildApplicationQuery(cursor, limit);
    const body = buildApplicationSearchBody(params, screening_id);

    return request(`/api/v1/application/parsed?${qs.toString()}`,
        {
            method: "POST",
            ...(signal ? { signal } : {}),
            body: JSON.stringify(body),
        }
    ) as Promise<GetApplicationsResponseType>;
};