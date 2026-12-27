import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));
vi.mock("@/lib/api", () => ({ request: requestMock, API_BASE: "http://localhost:8000" }));

import {
  getJobListing,
  prepareJobListing,
  saveStructuredJobData,
  setJobListingApplications,
  setJobListingVisibility,
} from "@/modules/screening/apis/jobListing.api";

describe("job listing recruiter routes", () => {
  beforeEach(() => requestMock.mockReset());

  it("reads the owned listing and prepares it with optional regeneration", async () => {
    await getJobListing("job-1");
    await prepareJobListing("job-1");
    await prepareJobListing("job-1", true);

    expect(requestMock.mock.calls).toEqual([
      ["/api/v2/screenings/job-1/job-listing", { signal: undefined }],
      ["/api/v2/screenings/job-1/prepare-job-post", { method: "POST" }],
      ["/api/v2/screenings/job-1/prepare-job-post", { method: "POST", body: '{"regenerate":true}' }],
    ]);
  });

  it("uses separate open, list, unlist and close controls", async () => {
    await setJobListingApplications("job-1", true);
    await setJobListingVisibility("job-1", true);
    await setJobListingVisibility("job-1", false);
    await setJobListingApplications("job-1", false);

    expect(requestMock.mock.calls).toEqual([
      ["/api/v2/screenings/job-1/job-listing/open", { method: "POST" }],
      ["/api/v2/screenings/job-1/job-listing/list", { method: "POST" }],
      ["/api/v2/screenings/job-1/job-listing/unlist", { method: "POST" }],
      ["/api/v2/screenings/job-1/job-listing/close", { method: "POST" }],
    ]);
  });

  it("sends edited structured data to the owned listing", async () => {
    const data: Parameters<typeof saveStructuredJobData>[1] = {
      title: "Engineer",
      summary: null,
      sections: [{ heading: null, paragraphs: ["Build software"], bullets: [] }],
      company_name: null,
      location_country: null,
      location_locality: null,
      fully_remote: null,
      eligible_countries: [],
      employment_type: null,
      application_deadline: null,
    };
    await saveStructuredJobData("job-1", data);
    expect(requestMock).toHaveBeenCalledWith("/api/v2/screenings/job-1/job-listing/structured-data", {
      method: "PUT",
      body: JSON.stringify({ structured_job_data: data }),
    });
  });

  it("sends the full edited job without bracketed placeholders", async () => {
    const data: Parameters<typeof saveStructuredJobData>[1] = {
      title: "NodeJS Developer",
      summary: "Build and maintain backend services and APIs.",
      sections: [
        { heading: "Responsibilities", paragraphs: ["Develop backend services."], bullets: ["Build and maintain APIs."] },
        { heading: "Compensation", paragraphs: ["[Annual salary range]"], bullets: [] },
        { heading: "Benefits", paragraphs: ["Health coverage. [Add benefits]"], bullets: ["[Other benefits]"] },
        { heading: "Requirements", paragraphs: [], bullets: ["Experience with Node.js.", "[Years of experience]"] },
        { heading: "About us", paragraphs: ["Work with Hiresort."], bullets: ["[Add company details]"] },
      ],
      company_name: "Hiresort",
      fully_remote: true,
      employment_type: "FULL_TIME",
      location_country: null,
      location_locality: null,
      eligible_countries: [],
      application_deadline: null,
    };

    await saveStructuredJobData("job-1", data);

    const [, options] = requestMock.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({
      structured_job_data: {
        ...data,
        sections: [
          data.sections[0],
          { heading: "Benefits", paragraphs: ["Health coverage."], bullets: [] },
          { heading: "Requirements", paragraphs: [], bullets: ["Experience with Node.js."] },
          { heading: "About us", paragraphs: ["Work with Hiresort."], bullets: [] },
        ],
      },
    });
  });
});
