import { request } from "@/lib/api";
import type {
  ApplicationActivityPage,
  MarkActivityReadResponse,
  ScreeningActivityPage,
} from "@/modules/screening/types/screening.type";

const PAGE_SIZE = 50;

function activityQuery(cursor?: number): string {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor !== undefined) params.set("cursor", String(cursor));
  return params.toString();
}

export function getScreeningActivity(
  screeningId: string,
  cursor?: number,
): Promise<ScreeningActivityPage> {
  return request<ScreeningActivityPage>(
    `/api/v1/screenings/${screeningId}/activities?${activityQuery(cursor)}`,
  );
}

export function getCandidateActivity(
  screeningId: string,
  resumeId: string,
  cursor?: number,
): Promise<ApplicationActivityPage> {
  return request<ApplicationActivityPage>(
    `/api/v1/screenings/${screeningId}/resumes/${resumeId}/activities?${activityQuery(cursor)}`,
  );
}

export function markCandidateActivityRead(
  screeningId: string,
  resumeId: string,
  throughActivityId: number,
): Promise<MarkActivityReadResponse> {
  return request<MarkActivityReadResponse>(
    `/api/v1/screenings/${screeningId}/resumes/${resumeId}/activities/read`,
    {
      method: "POST",
      body: JSON.stringify({ through_activity_id: throughActivityId }),
    },
  );
}
