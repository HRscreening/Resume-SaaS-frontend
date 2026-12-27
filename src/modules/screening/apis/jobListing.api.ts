import { API_BASE, ApiError, getAuthHeader, request } from "@/lib/api";
import { clearSessionHint } from "@/lib/sessionHint";

export interface StructuredJobData {
  title: string;
  summary: string | null;
  sections: { heading: string | null; paragraphs: string[]; bullets: string[] }[];
  company_name: string | null;
  location_country: string | null;
  location_locality: string | null;
  fully_remote: boolean | null;
  eligible_countries: string[];
  employment_type: string | null;
  application_deadline: string | null;
}

const withoutPlaceholders = (text: string) => text.replace(/\[[^\[\]\r\n]*\]/g, "").trim();
const optionalText = (text: string | null) => text === null ? null : withoutPlaceholders(text) || null;

export function cleanStructuredJobData(data: StructuredJobData): StructuredJobData {
  return {
    title: withoutPlaceholders(data.title),
    summary: optionalText(data.summary),
    sections: data.sections.map((section) => ({
      heading: optionalText(section.heading),
      paragraphs: section.paragraphs.map(withoutPlaceholders).filter(Boolean),
      bullets: section.bullets.map(withoutPlaceholders).filter(Boolean),
    })).filter((section) => section.paragraphs.length > 0 || section.bullets.length > 0),
    company_name: optionalText(data.company_name),
    location_country: optionalText(data.location_country),
    location_locality: optionalText(data.location_locality),
    fully_remote: data.fully_remote,
    eligible_countries: data.eligible_countries.map(withoutPlaceholders).filter(Boolean),
    employment_type: optionalText(data.employment_type),
    application_deadline: optionalText(data.application_deadline),
  };
}

export interface JobListing {
  screening_id: string;
  preparation_status: "pending" | "ready" | "failed";
  checker_findings: { field: string; issue: string; explanation: string }[];
  message: string | null;
  structured_job_data: StructuredJobData | null;
  accepting_public_applications: boolean;
  listed_on_hiresort: boolean;
  public_url: string;
  opened_at: string | null;
  closed_at: string | null;
  listed_at: string | null;
  listing_expires_at: string | null;
}

const listingPath = (id: string) => `/api/v2/screenings/${encodeURIComponent(id)}/job-listing`;

export const getJobListing = (id: string, signal?: AbortSignal) =>
  request<JobListing>(listingPath(id), { signal });

export const prepareJobListing = (id: string, regenerate = false) =>
  request<JobListing>(`/api/v2/screenings/${encodeURIComponent(id)}/prepare-job-post`, {
    method: "POST",
    ...(regenerate ? { body: JSON.stringify({ regenerate: true }) } : {}),
  });

export const setJobListingApplications = (id: string, open: boolean) =>
  request<JobListing>(`${listingPath(id)}/${open ? "open" : "close"}`, { method: "POST" });

export const setJobListingVisibility = (id: string, listed: boolean) =>
  request<JobListing>(`${listingPath(id)}/${listed ? "list" : "unlist"}`, { method: "POST" });

export const saveStructuredJobData = (id: string, structuredJobData: StructuredJobData) =>
  request<JobListing>(`${listingPath(id)}/structured-data`, {
    method: "PUT",
    body: JSON.stringify({ structured_job_data: cleanStructuredJobData(structuredJobData) }),
  });

export async function downloadJobDescription(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v2/screenings/${encodeURIComponent(id)}/download-jd`, {
    headers: await getAuthHeader(),
  });
  if (!response.ok) {
    if (response.status === 401) clearSessionHint();
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, typeof body.detail === "string" ? body.detail : "Could not download the job description");
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  const disposition = response.headers.get("Content-Disposition");
  const filename = disposition?.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)/i)?.[1];
  const redirectedName = response.redirected ? new URL(response.url).pathname.split("/").pop() : null;
  anchor.download = filename ? decodeURIComponent(filename.trim()) : redirectedName || `${id}.pdf`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
