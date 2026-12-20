import { request } from "@/lib/api";
import { StagesMap, HiringStage } from "@/modules/screening/types/screening.type";

export async function saveScreeningStages(
  screeningId: string,
  stages: StagesMap,
): Promise<string> {
  return request<string>(`/api/v2/screenings/${screeningId}/save-stages`, {
    method: "POST",
    body: JSON.stringify(stages),
  });
}

// Update the application stage using the same endpoint as bulk stage updates.
export async function updateCandidateStage(
  screeningId: string,
  applicationId: string,
  stage: HiringStage,
): Promise<string> {
  return request<string>(
    `/api/v1/application/${screeningId}/update-stage`,
    { method: "POST", body: JSON.stringify({ application_ids: [applicationId], new_stage: stage }) },
  );
}
