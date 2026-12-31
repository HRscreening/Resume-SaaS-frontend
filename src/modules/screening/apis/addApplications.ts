import { request, getAuthHeader, API_BASE } from "@/lib/api";
import type { RegisteredIngestion } from "@/modules/screening/types/progress.type";

type Resume = {
    fileName: string;
    path: string;
}

type AddResumesArgs = {
    resumes: Resume[];
    screening_id: string;
    screen_all: boolean;
}


export type AddApplicationsResponse = {
    ingestions: RegisteredIngestion[];
    batch_id: string | null;
};

export function addApplications({ resumes, screening_id, screen_all }: AddResumesArgs) {
    return request<AddApplicationsResponse>(`/api/v1/application/${screening_id}/add-applications`, {
        method: "POST",
        body: JSON.stringify({ resumes, screen_all }),
    });
}


import { clearSessionHint } from "@/lib/sessionHint";

type BaseMultiResumeVariables = {
  screeningId: string;
  resumeIds: string[];
};


export async function exportSelectedApplications(
  { screeningId, resumeIds }: BaseMultiResumeVariables
): Promise<{ blob: Blob; filename: string | null }> {



  const res = await fetch(
    `${API_BASE}/api/v1/screenings/${screeningId}/export/applications/selected`,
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
