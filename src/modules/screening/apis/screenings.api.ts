import { request, getAuthHeader, API_BASE, } from "@/lib/api"
import type { CandidateQueryState, Screening, ScreeningResultsPage, AdvancedSearchResultsPage } from "@/modules/screening/types/screening.type";
import { buildScreeningQuery, buildApplicationSearchBody } from "@/modules/screening/utils/queryEncoding";
import type { ScreeningsSearchParams, ScreeningSearchParams as ScoredResumeSearchFilterSchema } from "@/modules/screening/types/searchSchema";
import { collectApplicationPages } from "./collectApplicationPages";
import { clearSessionHint } from "@/lib/sessionHint";


export async function listScreenings(
  params: ScreeningsSearchParams
): Promise<Screening[]> {


  const qs = new URLSearchParams({
    type: params.type,
  });

  return request<Screening[]>(
    `/api/v2/screenings?${qs.toString()}`
  );
}
/**
 * This function fetches a screening by its ID from the API and returns a promise that resolves to a Screening object.
 * 
 */
export async function getScreeningById(id: string): Promise<Screening> {
  return request<Screening>(`/api/v2/screenings/${id}`);
}



export async function getScoredResumes(
  screeningId: string | undefined,
  params: ScoredResumeSearchFilterSchema,
  cursor?: string | null,
  limit?: number,
  signal?: AbortSignal
): Promise<AdvancedSearchResultsPage> {
  const qs = buildScreeningQuery(cursor, limit);

  const body = buildApplicationSearchBody(params, screeningId);

  return request<AdvancedSearchResultsPage>(`/api/v1/application/scored?${qs.toString()}`,
    {
      method: "POST",
      ...(signal ? { signal } : {}),
      body: JSON.stringify(body),
    }
  );
}



export async function exportScoredResumes(
  screeningId: string,
  params: ScoredResumeSearchFilterSchema,
): Promise<{ blob: Blob; filename: string | null }> {

  const { pages } = await collectApplicationPages(cursor => getScoredResumes(screeningId, params, cursor, 30));
  const items = pages.flatMap(page => page.items);
  const resumeIds = items.map(item => item.resume_id);
  if (resumeIds.some(id => id === null)) throw new Error("Some matching applications have no available resume.");
  return exportSelectedScreenings({ screeningId, resumeIds: [...new Set(resumeIds.filter((id): id is string => id !== null))] });
}


export async function archiveScreening(screeningId: string): Promise<void> {
  return request<void>(`/api/v2/screenings/${screeningId}/archive`, {
    method: "POST",
  });
}

export async function unarchiveScreening(screeningId: string): Promise<void> {
  return request<void>(`/api/v2/screenings/${screeningId}/unarchive`, {
    method: "POST",
  });
}

export async function deleteScreening(screeningId: string): Promise<void> {
  return request<void>(`/api/v2/screenings/${screeningId}`, {
    method: "DELETE",
  });
}

export async function undeleteScreening(screeningId: string): Promise<void> {
  return request<void>(`/api/v2/screenings/${screeningId}/undelete`, {
    method: "POST",
  });
}







// ----------------- Common to both Parsed And Scored Resume APIs(Can me moved to other file if required) -----------------

// These 3 apis also supports multiple res

// Archive
export async function archiveResume({ screeningId, resumeId }: { screeningId: string, resumeId: string }): Promise<void> {
  return archiveResumeMulti({ screeningId, resumeIds: [resumeId] });
}


// Unarchive
export async function unarchiveResume({ screeningId, resumeId }: { screeningId: string, resumeId: string }): Promise<void> {
  return unarchiveResumeMulti({ screeningId, resumeIds: [resumeId] });
}


// 
export async function deleteResume({ screeningId, resumeId }: { screeningId: string, resumeId: string }): Promise<void> {
  return deleteResumeMulti({ screeningId, resumeIds: [resumeId] });
}

export async function undeleteResume({ screeningId, resumeId }: { screeningId: string, resumeId: string }): Promise<void> {
  return undeleteResumeMulti({ screeningId, resumeIds: [resumeId] });
}



// -------------------------------- MultiSelect Resume Actions --------------------------------

type BaseMultiResumeVariables = {
  screeningId: string;
  resumeIds: string[];
};


// Rescore
export async function rescoreScreenings(
  { screeningId, resumeIds }: BaseMultiResumeVariables

): Promise<{ screening_id: string; batch_id: string; total_resumes: number }> {
  return request<{ screening_id: string; batch_id: string; total_resumes: number }>(
    `/api/v1/scores/${screeningId}/rescore`,
    {
      method: "POST",
      body: JSON.stringify({ resume_ids: resumeIds ?? {} }),
    },
  );
}


//Share
export async function shareScreenings(
  { screeningId, resumeIds,emails,note,oauthConnectionId }: BaseMultiResumeVariables & { emails: string[]; note?: string; oauthConnectionId?: string }
): Promise<void> {

  const body = {
    emails: emails ?? [],
    note: note || null,
    resume_ids: resumeIds ?? [],
    ...(oauthConnectionId ? { oauth_connection_id: oauthConnectionId } : {}),
  }

  return request(
    `/api/v1/screenings/${screeningId}/share-report`,
    {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    },
  );
}

// Export 

export async function exportSelectedScreenings(
  { screeningId, resumeIds }: BaseMultiResumeVariables
): Promise<{ blob: Blob; filename: string | null }> {



  const res = await fetch(
    `${API_BASE}/api/v1/screenings/${screeningId}/export-selected`,
    {
      method: "POST",
      body: JSON.stringify(resumeIds ?? []),
      headers: {
        ...(await getAuthHeader()),
        "Content-Type": "application/json",
      },
    },
  );
  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    throw new Error("Export failed");
  }
  const disposition = res.headers.get("Content-Disposition");
  const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].trim()) : null;
  return { blob: await res.blob(), filename };


}

// Download
export async function downloadSelectedResumes(
  { screeningId, resumeIds }: BaseMultiResumeVariables
): Promise<{ blob: Blob; filename: string | null }> {

  const res = await fetch(
    `${API_BASE}/api/v1/screenings/${screeningId}/resumes/download`,
    {
      method: "POST",
      body: JSON.stringify(resumeIds ?? []),
      headers: {
        ...(await getAuthHeader()),
        "Content-Type": "application/json",
      },
    },
  );

  if (!res.ok) {
    if (res.status === 401) clearSessionHint();
    throw new Error("Resume download failed");
  }

  const disposition = res.headers.get("Content-Disposition");

  const match = disposition?.match(
    /filename\*?=(?:UTF-8''|")?([^";]+)/i
  );

  const filename = match
    ? decodeURIComponent(match[1].trim())
    : null;

  return {
    blob: await res.blob(),
    filename,
  };
}

//Change Stage
export async function changeScreeningsStage(
  { screeningId, resumeIds, newStage }: BaseMultiResumeVariables & { newStage: string }
): Promise<void> {

  const body = {
    application_ids: resumeIds,
    new_stage: newStage,
  };

  return request(
    `/api/v1/application/${screeningId}/update-stage`,
    {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    },
  );
}





// Call
export async function callSelectedScreenings(
  { screeningId, resumeIds }: BaseMultiResumeVariables
): Promise<{
  created: any[];
  skipped: any[];
}> {
  // To be
  return request(
    `/api/v1/screenings/${screeningId}/voice/calls-multiple`,
    {
      method: "POST",
      body: JSON.stringify(resumeIds),
    },
  );

}


export async function archiveResumeMulti({ screeningId, resumeIds }: { screeningId: string, resumeIds: string[] }): Promise<void> {
  return request<void>(`/api/v1/application/${screeningId}/archive`, {
    method: "POST",
    body: JSON.stringify(resumeIds),
  });
}


// Unarchive
export async function unarchiveResumeMulti({ screeningId, resumeIds }: { screeningId: string, resumeIds: string[] }): Promise<void> {
  return request<void>(`/api/v1/application/${screeningId}/unarchive`, {
    method: "POST",
    body: JSON.stringify(resumeIds),
  });
}


// 
export async function deleteResumeMulti({ screeningId, resumeIds }: { screeningId: string, resumeIds: string[] }): Promise<void> {
  return request<void>(`/api/v1/application/${screeningId}/delete`, {
    method: "DELETE",
    body: JSON.stringify(resumeIds),
  });
}


export async function undeleteResumeMulti({ screeningId, resumeIds }: BaseMultiResumeVariables): Promise<void> {
  return request<void>(`/api/v1/application/${screeningId}/undelete`, {
    method: "POST",
    body: JSON.stringify(resumeIds),
  });
}

// Screen/Rescore
import { ResumeScoringBodyType } from "@/modules/screening/types/progress.type";
export type ScreenResumesResponse = {
  message?: string;
  data: ResumeScoringBodyType[];
  batch_id: string;
}

export const screenResume = async (
  { resumeIds, screeningId, isRescore = false }: BaseMultiResumeVariables & { isRescore?: boolean }
): Promise<ScreenResumesResponse> => {
  try {
    const url = isRescore
      ? `/api/v1/screenings/${screeningId}/screen-applications?is_rescore=true`
      : `/api/v1/screenings/${screeningId}/screen-applications`;
    const res = await request(url, {
      'method': 'POST',
      'body': JSON.stringify(resumeIds)
    });

    // console.log("Screening response:", res); // Log the response for debugging
    return res as ScreenResumesResponse;
  } catch (error) {
    throw error;
  }
}
