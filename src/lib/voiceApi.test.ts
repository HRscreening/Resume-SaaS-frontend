import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  API_BASE, cancelScheduledCall, downloadVoiceScorecard, getCallCandidate,
  getCallTranscript, listCallCandidates, listVoiceCalls, overrideCallScorecard,
  rescheduleVoiceCall, triggerVoiceCalls,
} from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { toScheduledAt } from "@/lib/scheduleTime";
import { voiceQueryKeys } from "@/lib/voiceQueryKeys";
import { callSelectedScreenings } from "@/modules/screening/apis/screenings.api";

vi.mock("@/lib/auth", () => ({ getAccessToken: async () => "test-token" }));

const screeningId = "screening-id";
const applicationId = "application-id";
const callId = "call-id";
const prefix = `${API_BASE}/api/v2/screenings/${screeningId}/voice`;
const fetchMock = vi.fn<typeof fetch>();

describe("Voice API V2", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    queryClient.clear();
    vi.unstubAllGlobals();
  });

  it("starts a single call for the selected application", async () => {
    await triggerVoiceCalls(screeningId, [applicationId], null, "+15550100123");
    expect(fetchMock).toHaveBeenCalledWith(`${prefix}/calls`, expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ application_ids: [applicationId], phone_override: "+15550100123" }),
    }));
  });

  it("schedules a bulk selection through the same endpoint and retains skipped application IDs", async () => {
    const skipped = { application_id: "unlinked", code: "no_linked_resume", reason: "This application has no linked resume." };
    fetchMock.mockResolvedValueOnce(Response.json({ created: [{ id: callId, application_id: applicationId }], skipped: [skipped] }));
    const localTime = "2099-01-15T14:30";
    const scheduledAt = toScheduledAt(localTime);

    const response = await callSelectedScreenings({ screeningId, applicationIds: [applicationId, "unlinked"], scheduledAt });

    expect(scheduledAt).toMatch(/[+-]\d{2}:\d{2}$/);
    expect(Date.parse(scheduledAt)).toBe(Date.parse(localTime));
    expect(fetchMock).toHaveBeenCalledWith(`${prefix}/calls`, expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ application_ids: [applicationId, "unlinked"], scheduled_at: scheduledAt }),
    }));
    expect(response.skipped).toEqual([skipped]);
  });

  it("rejects empty selections, multi-application overrides, and invalid scheduling times before sending", async () => {
    await expect(triggerVoiceCalls(screeningId, [])).rejects.toThrow("Select at least one");
    await expect(triggerVoiceCalls(screeningId, [applicationId, "other"], null, "+15550100123")).rejects.toThrow("exactly one");
    await expect(triggerVoiceCalls(screeningId, [applicationId], "2099-01-15T14:30")).rejects.toThrow("timezone offset");
    await expect(rescheduleVoiceCall(screeningId, callId, "2000-01-15T14:30:00Z")).rejects.toThrow("future time");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses application IDs for Phone details and the PDF and call IDs for call actions and transcripts", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ candidates: [], has_more: true, next_offset: 100 }));
    expect(await listCallCandidates(screeningId)).toMatchObject({ next_offset: 100 });
    await getCallCandidate(screeningId, applicationId);
    fetchMock.mockResolvedValueOnce(Response.json({ calls: [{ id: callId }] }));
    expect(await listVoiceCalls(screeningId)).toEqual([{ id: callId }]);
    const scheduledAt = "2099-01-15T14:30:00+05:30";
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await rescheduleVoiceCall(screeningId, callId, scheduledAt);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await cancelScheduledCall(screeningId, callId);
    await getCallTranscript(screeningId, callId);
    fetchMock.mockResolvedValueOnce(new Response("%PDF-test", { headers: { "Content-Disposition": 'attachment; filename="scorecard.pdf"' } }));
    expect((await downloadVoiceScorecard(screeningId, applicationId)).filename).toBe("scorecard.pdf");

    expect(fetchMock.mock.calls.map(([url, options]) => [url, options?.method ?? "GET"])).toEqual([
      [`${prefix}/candidates?offset=0&limit=100`, "GET"],
      [`${prefix}/candidates/${applicationId}`, "GET"],
      [`${prefix}/calls`, "GET"],
      [`${prefix}/calls/${callId}/schedule`, "PATCH"],
      [`${prefix}/calls/${callId}`, "DELETE"],
      [`${prefix}/calls/${callId}/transcript`, "GET"],
      [`${prefix}/candidates/${applicationId}/scorecard/download`, "GET"],
    ]);
  });

  it("refreshes the application detail and calls after a scorecard override", async () => {
    const detailKey = voiceQueryKeys.candidate(screeningId, applicationId);
    const otherKey = voiceQueryKeys.candidate(screeningId, "other");
    const callsKey = voiceQueryKeys.calls(screeningId);
    for (const key of [detailKey, otherKey, callsKey]) queryClient.setQueryData(key, {});
    const scorecard = { call_id: callId, application_id: applicationId, overall_score: 90 };
    fetchMock.mockResolvedValueOnce(Response.json(scorecard));

    await overrideCallScorecard(screeningId, callId, { overall_score: 90 });

    expect(fetchMock).toHaveBeenCalledWith(`${prefix}/calls/${callId}/scorecard/override`, expect.objectContaining({ method: "PUT" }));
    expect(queryClient.getQueryData(["call-scorecard", screeningId, callId])).toEqual(scorecard);
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(callsKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(false);
  });
});
