import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useErrorToast } from "@/lib/useErrorToast";
import { useVoiceApplicationId } from "@/hooks/useVoiceCandidates";
import { invalidateVoiceQueries, voiceQueryKeys } from "@/lib/voiceQueryKeys";
import {
  getCallCandidate,
  triggerVoiceCalls,
  cancelScheduledCall,
  downloadVoiceScorecard,
  rescheduleVoiceCall,
} from "@/lib/api";
import type {
  CandidateLatestCall,
  CallDisplayStatus,
  VoiceCandidateSummary,
} from "@/types";
import { VoiceScorecardDetails } from "./VoiceScorecardDetails";
import { InterruptionNotice } from "./InterruptionNotice";
import { toInputValue, defaultScheduleValue, isFuture, toScheduledAt } from "@/lib/scheduleTime";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { useAccount } from "@/hooks/useAccount";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface CandidateVoicePanelProps {
  screeningId: string;
  applicationId?: string | null;
  resumeId?: string | null;
  candidateName?: string | null;
  readOnly?: boolean;
}

// Call display buckets still moving through the pipeline → keep polling.
const ACTIVE: CallDisplayStatus[] = ["queued", "calling", "in_interview", "processing"];

function isScheduledPending(c: CandidateLatestCall): boolean {
  return (
    c.display_status === "queued" &&
    c.scheduled_at != null &&
    new Date(c.scheduled_at).getTime() > Date.now()
  );
}

function statusBadge(s: CallDisplayStatus): { label: string; cls: string } {
  switch (s) {
    case "queued": return { label: "Queued", cls: "bg-slate-50 border-slate-200 text-slate-700" };
    case "calling": return { label: "Calling…", cls: "bg-blue-50 border-blue-200 text-blue-700" };
    case "in_interview": return { label: "In interview", cls: "bg-indigo-50 border-indigo-200 text-indigo-700" };
    case "processing": return { label: "Processing", cls: "bg-violet-50 border-violet-200 text-violet-700" };
    case "ready": return { label: "Completed", cls: "bg-green-50 border-green-200 text-green-700" };
    case "withdrawn": return { label: "Withdrew", cls: "bg-rose-50 border-rose-200 text-rose-700" };
    case "quit_midway": return { label: "Quit midway", cls: "bg-orange-50 border-orange-200 text-orange-700" };
    case "unreachable": return { label: "Unreachable", cls: "bg-amber-50 border-amber-200 text-amber-700" };
    default: return { label: s, cls: "bg-slate-50 border-slate-200 text-slate-700" };
  }
}

function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds == null || seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function interruptionLabel(stage: CandidateLatestCall["interruption_stage"]): string | null {
  switch (stage) {
    case "opening": return "Ended during opening";
    case "mid_interview": return "Ended during interview";
    case "closing": return "Ended during closing";
    default: return null;
  }
}

function recordingLabel(status: CandidateLatestCall["recording_status"]): string {
  switch (status) {
    case "ready": return "Available";
    case "processing": return "Processing";
    case "failed": return "Unavailable";
    default: return "Not available";
  }
}

/** Default the schedule picker to ~1 hour out, in the user's local time. */

const PhoneIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3.5C2 2.7 2.7 2 3.5 2h1.2c.4 0 .7.3.8.6l.6 2c.1.3 0 .6-.2.8l-1 .8a8 8 0 0 0 3.4 3.4l.8-1c.2-.2.5-.3.8-.2l2 .6c.3.1.6.4.6.8v1.2c0 .8-.7 1.5-1.5 1.4A10.5 10.5 0 0 1 2 3.5z" />
  </svg>
);

/**
 * Per-candidate voice-screening controls, shown inside the candidate detail
 * drawer. Surfaces the whole voice loop where the recruiter is already looking:
 * call now, schedule a call, cancel a scheduled call, and read the transcript +
 * score once the interview is done.
 */
export function CandidateVoicePanel(props: CandidateVoicePanelProps) {
  const { applicationId, isLoading, isError } = useVoiceApplicationId(
    props.screeningId, props.resumeId ?? "", props.applicationId,
  );
  if (!applicationId) {
    return (
      <p className="py-10 text-center text-sm text-[#737373]" role="status">
        {isLoading ? "Loading application…" : isError ? "Could not load the screening application." : "This resume has no matching screening application."}
      </p>
    );
  }
  return <ApplicationVoicePanel key={`${props.screeningId}:${applicationId}`} {...props} applicationId={applicationId} />;
}

function ApplicationVoicePanel({ screeningId, applicationId, resumeId, candidateName, readOnly = false }: CandidateVoicePanelProps & { applicationId: string }) {
  const { canWrite: accountCanWrite } = useAccount();
  const canWrite = accountCanWrite && !readOnly;
  const analytics = useAnalytics();
  const trackedVoiceCalls = useRef(new Set<string>());
  const queryClient = useQueryClient();
  const [scheduling, setScheduling] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [downloadingScorecard, setDownloadingScorecard] = useState(false);
  // Non-null ⇒ the picker is moving THIS existing call rather than booking a
  // new one. Drives which mutation Confirm fires.
  const [movingCallId, setMovingCallId] = useState<string | null>(null);
  // TEMPORARY (2026-07-13): editable dial number. null ⇒ use the candidate's
  // number from their resume; any edit overrides just this call. Remove the
  // PhoneEditor + this state to revert to read-only phone display.
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [editingPhone, setEditingPhone] = useState(false);

  const {
    data: candidateResp,
    isPending: candidatePending,
    isFetching: candidateFetching,
    isError: candidateError,
    error: candidateQueryError,
    refetch: refetchCandidate,
  } = useQuery({
    queryKey: voiceQueryKeys.candidate(screeningId, applicationId),
    queryFn: () => getCallCandidate(screeningId, applicationId),
    staleTime: 15_000,
    // Opening Phone should always reconcile with the server. Otherwise a
    // cached pre-call response can hide a call created in another surface.
    refetchOnMount: "always",
    // The candidate endpoint includes its latest call. Poll only this compact
    // resource while it can change instead of reloading every call in the screening.
    refetchInterval: (q) => {
      const call = q.state.data?.latest_call;
      if (!call || !ACTIVE.includes(call.display_status)) return false;
      return isScheduledPending(call) ? 15_000 : 3000;
    },
  });

  const invalidate = () => invalidateVoiceQueries(queryClient, screeningId, [applicationId]);

  const showError = useErrorToast();
  const callMut = useMutation({
    mutationFn: (vars: { iso?: string; phone?: string | null }) =>
      triggerVoiceCalls(screeningId, [applicationId], vars.iso, vars.phone),
    onSuccess: (res, vars) => {
      setScheduling(false);
      if (res.created.length) {
        analytics.track(
          vars.iso ? AnalyticsEvent.VOICE_SCREENING_SCHEDULED : AnalyticsEvent.VOICE_SCREENING_STARTED,
          { screeningId, applicationId, resumeId },
        );
        toast.success(
          vars.iso
            ? `Scheduled ${candidateName ?? "candidate"} for ${new Date(vars.iso).toLocaleString()}`
            : `Calling ${candidateName ?? "candidate"}…`,
        );
      } else {
        toast.error(res.skipped.find(item => item.application_id === applicationId)?.reason ?? "Could not start call");
      }
      return invalidate();
    },
    onError: (e: unknown) => showError(e, e instanceof Error ? e.message : "Could not start call"),
  });

  const cancelMut = useMutation({
    mutationFn: (callId: string) => cancelScheduledCall(screeningId, callId),
    onSuccess: (_data, callId) => {
      analytics.track(AnalyticsEvent.VOICE_SCREENING_CANCELLED, {
        screeningId,
        applicationId,
        resumeId,
        callId,
      });
      toast.success("Call cancelled");
      return invalidate();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Could not cancel"),
  });

  // Moving an existing booking, as opposed to creating one. Kept separate from
  // callMut because it must not create a second call for this candidate — the
  // old behaviour (cancel, then schedule again) briefly left them with none.
  const rescheduleMut = useMutation({
    mutationFn: (vars: { callId: string; iso: string }) =>
      rescheduleVoiceCall(screeningId, vars.callId, vars.iso),
    onSuccess: (_res, vars) => {
      setScheduling(false);
      setMovingCallId(null);
      toast.success(`Interview moved to ${new Date(vars.iso).toLocaleString()}`);
      return invalidate();
    },
    onError: (e: unknown) =>
      // The backend 409s once the dispatcher has claimed the call. Say so
      // plainly: the recruiter's next move is to let it run, not to retry.
      toast.error(e instanceof Error ? e.message : "Could not move this interview"),
  });

  const isLoading = candidatePending;
  const voiceReady = candidateResp?.voice_ready ?? false;
  const candidate: VoiceCandidateSummary | undefined = candidateResp?.candidate;
  const latestCall: CandidateLatestCall | null | undefined = candidateResp?.latest_call;
  useEffect(() => {
    if (!latestCall || latestCall.display_status !== "ready" || trackedVoiceCalls.current.has(latestCall.id)) return;
    trackedVoiceCalls.current.add(latestCall.id);
    analytics.track(AnalyticsEvent.VOICE_SCREENING_COMPLETED, {
      screeningId,
      applicationId,
      resumeId,
      callId: latestCall.id,
    });
  }, [analytics, applicationId, latestCall, resumeId, screeningId]);
  const busy = callMut.isPending || cancelMut.isPending || rescheduleMut.isPending;

  const handleDownloadScorecard = async () => {
    if (downloadingScorecard) return;
    setDownloadingScorecard(true);

    try {
      const { blob, filename } = await downloadVoiceScorecard(screeningId, applicationId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename ?? `voice-scorecard-${applicationId}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      showError(
        error,
        error instanceof Error ? error.message : "Could not download voice scorecard",
      );
    } finally {
      setDownloadingScorecard(false);
    }
  };

  // TEMPORARY (2026-07-13): the number we'll actually dial. Defaults to the
  // candidate's resume phone; the recruiter can override it for a test call.
  const knownPhone = candidate?.candidate_phone ?? candidate?.phone_e164 ?? "";
  const phoneValue = phoneDraft ?? knownPhone;
  const phoneOverride = phoneDraft?.trim() || undefined;
  const missingResumeReason = candidate?.reason_code === "no_linked_resume"
    ? candidate.reason
    : callMut.data?.skipped.find(item => item.application_id === applicationId && item.code === "no_linked_resume")?.reason
      ?? (resumeId === null ? "This application has no linked resume." : undefined);
  const canSupplyPhone = candidate?.reason_code === "no_phone" || candidate?.reason_code === "invalid_phone";
  const hasSuppliedPhone = Boolean(phoneDraft?.trim());
  const canPlaceCall = !missingResumeReason && Boolean(candidate?.eligible || (canSupplyPhone && hasSuppliedPhone));
  const canScheduleCall = canPlaceCall || (!missingResumeReason && candidate?.reason_code === "outside_calling_window");
  // Phone override stays available (test calls need it) but no longer occupies
  // the panel by default: plain text + "edit" until the recruiter asks for it.
  const phoneEditor = editingPhone ? (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-medium text-[#737373]">Number to dial</label>
      <input
        type="tel"
        value={phoneValue}
        onChange={(e) => setPhoneDraft(e.target.value)}
        placeholder="+91XXXXXXXXXX"
        autoFocus
        className="h-8 px-2 w-full max-w-[240px] border border-[#D4D4D4] rounded-lg text-xs text-[#0F0F0F] focus:outline-none focus:border-[#0F0F0F]"
      />
    </div>
  ) : (
    <div className="flex items-center gap-2 text-xs text-[#737373]">
      <span>{phoneValue || "No number on file"}</span>
      {canWrite && (
        <button
          onClick={() => setEditingPhone(true)}
          className="text-[11px] font-medium text-[#0F0F0F] underline underline-offset-2 hover:text-[#C85A17]"
        >
          {phoneValue ? "edit" : "add phone number"}
        </button>
      )}
    </div>
  );

  // ── Loading state ──────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-16 text-xs text-[#737373]">
        <Loader2 size={16} className="animate-spin" />
        Loading phone interview…
      </div>
    );
  }

  if (candidateError) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-red-100 bg-red-50 p-4">
        <p className="text-xs text-red-700">
          {candidateQueryError instanceof Error
            ? candidateQueryError.message
            : "Could not load this candidate's phone interview."}
        </p>
        {!readOnly && (
          <button
            type="button"
            onClick={() => void refetchCandidate()}
            className="h-8 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  // ── Voice round not configured ───────────────────────────────────────────
  if (!voiceReady && !latestCall && !missingResumeReason) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-[#404040]"><PhoneIcon size={14} /></span>
          <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide">Voice Screening</p>
          {candidateFetching && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#A3A3A3]">
              <Loader2 size={11} className="animate-spin" /> Updating…
            </span>
          )}
        </div>
        <div className="bg-[#F5F3EE] rounded-xl p-4">
          <p className="text-xs text-[#404040] leading-relaxed">
            {readOnly
              ? "Voice screening is not configured for this screening."
              : "Set up the voice round for this screening to run an AI phone interview with this candidate."}
          </p>
        </div>
        {!readOnly && <Link
          to="/screenings/$id/voice"
          params={{ id: screeningId }}
          className="inline-flex h-8 px-3 items-center border border-[#0F0F0F] bg-[#0F0F0F] text-white text-xs font-medium rounded-lg hover:bg-[#262626]"
        >
          Set up voice round
        </Link>}
      </div>
    );
  }

  const openScheduler = () => {
    setMovingCallId(null);
    setScheduleAt(defaultScheduleValue());
    setScheduling(true);
  };

  /** Open the same picker prefilled with the booking's current time, so a small
   *  correction ("half an hour later") is an edit rather than a re-entry. */
  const openReschedule = (call: CandidateLatestCall) => {
    setMovingCallId(call.id);
    setScheduleAt(call.scheduled_at ? toInputValue(new Date(call.scheduled_at))
                                    : defaultScheduleValue());
    setScheduling(true);
  };

  const closeScheduler = () => { setScheduling(false); setMovingCallId(null); };

  const confirmSchedule = () => {
    if (!canWrite || busy || (!movingCallId && !canScheduleCall)) return;
    if (!isFuture(scheduleAt)) { toast.error("Pick a time in the future"); return; }
    const iso = toScheduledAt(scheduleAt);
    if (movingCallId) rescheduleMut.mutate({ callId: movingCallId, iso });
    else callMut.mutate({ iso, phone: phoneOverride });
  };

  // These are render helpers CALLED as functions, not components rendered as
  // <Element />. Declaring a component inside the render body gives it a new
  // function identity every render, so React treats it as a different type,
  // unmounts the old subtree and mounts a fresh one. That reset the scheduler's
  // datetime input on the first keystroke and stole its focus, which made the
  // field impossible to fill in. Calling them inlines the JSX into this
  // component's tree instead, so the input keeps its DOM node and its focus.
  const callButtons = (recall?: boolean) => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={() => callMut.mutate({ phone: phoneOverride })}
        disabled={busy || !canPlaceCall}
        className="inline-flex items-center gap-1.5 h-8 px-3 border border-[#0F0F0F] bg-[#0F0F0F] text-white text-xs font-medium rounded-lg hover:bg-[#262626] disabled:opacity-50"
      >
        <PhoneIcon />
        {callMut.isPending && !callMut.variables?.iso ? "Starting…" : recall ? "Call again" : "Call now"}
      </button>
      <button
        onClick={openScheduler}
        disabled={busy || !canScheduleCall}
        className="h-8 px-3 border border-[#D4D4D4] text-xs font-medium text-[#404040] rounded-lg hover:bg-white disabled:opacity-50"
      >
        Schedule
      </button>
    </div>
  );

  const scheduler = () => (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-[#404040]">
        {movingCallId ? "Move the interview to" : "Schedule the interview for"}
      </label>
      <input
        type="datetime-local"
        value={scheduleAt}
        onChange={(e) => setScheduleAt(e.target.value)}
        className="h-8 px-2 border border-[#D4D4D4] rounded-lg text-xs text-[#0F0F0F] focus:outline-none focus:border-[#0F0F0F]"
      />
      <div className="flex gap-2">
        <button onClick={closeScheduler} className="h-8 px-3 border border-[#D4D4D4] text-xs font-medium text-[#404040] rounded-lg hover:bg-white">Cancel</button>
        <button onClick={confirmSchedule} disabled={busy || (!movingCallId && !canScheduleCall)} className="h-8 px-3 border border-[#0F0F0F] bg-[#0F0F0F] text-white text-xs font-medium rounded-lg hover:bg-[#262626] disabled:opacity-50">
          {rescheduleMut.isPending ? "Moving…" : callMut.isPending ? "Scheduling…" : "Confirm"}
        </button>
      </div>
    </div>
  );

  // ── A call exists for this candidate ─────────────────────────────────────
  if (latestCall) {
    const chip = statusBadge(latestCall.display_status);
    const scheduled = isScheduledPending(latestCall);
    const queued = latestCall.display_status === "queued";
    const withdrew = latestCall.display_status === "withdrawn";
    // "Finished" for layout purposes: a withdrawn call has a transcript and a
    // scorecard row (qualification facts, no competency score), so it gets the
    // same affordances as a completed one. `done` alone still gates the green
    // dot, which would misread as a clean pass.
    const quitMidway = latestCall.display_status === "quit_midway";
    const done = latestCall.display_status === "ready" || withdrew || quitMidway;
    const active = ACTIVE.includes(latestCall.display_status) && !queued;
    const duration = formatDuration(latestCall.duration_seconds);

    return (
      <div className="space-y-4">
        {/* Section header */}

        <div className="space-y-2.5">

          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-[#404040]"><PhoneIcon size={14} /></span>
            <p className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-[#737373]">Voice Screening</p>
            {candidateFetching && (
              <Loader2 size={12} className="shrink-0 animate-spin text-[#A3A3A3]" aria-label="Updating voice screening" />
            )}
            </div>
            {scheduled ? (
              <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
                <span className="h-2 w-2 rounded-full bg-purple-500" />
                {latestCall.rescheduled_by_candidate ? "Rescheduled" : "Scheduled"}
              </span>
            ) : (
              <span className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${chip.cls}`}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: withdrew ? "#E11D48" : quitMidway ? "#EA580C" : done ? "#22C55E" : "#A3A3A3" }} />
                {chip.label}
              </span>
            )}
          </div>

          {/* Sharing is deliberately NOT here. The report covers resume plus
              voice, so it belongs to the candidate, not to the voice round —
              it lives once in the drawer header (AnalysisSheet). Mounting it
              here too put two Share buttons in the same open drawer. */}

          {/* Secondary actions get their own row so the status remains readable. */}
          {(done || latestCall.display_detail) && (
          <div className="flex flex-wrap items-center gap-2">
            {latestCall.display_detail && (
              <p className={`mr-auto text-[11px] ${withdrew ? "text-rose-700" : "text-[#737373]"}`}>
                {latestCall.display_detail}
              </p>
            )}
            {done && (
              <button
                type="button"
                onClick={handleDownloadScorecard}
                disabled={downloadingScorecard}
                className="shrink-0 inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#E8E5DF] px-2.5 text-xs font-medium text-[#404040] transition-colors hover:bg-[#F5F3EE] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {downloadingScorecard ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {downloadingScorecard ? "Downloading…" : "Download"}
              </button>
            )}

            {done && latestCall.has_transcript && (
              <a
                href={`/screenings/${screeningId}/voice/calls/${latestCall.id}/transcript`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E5DF] px-2.5 text-xs font-medium text-[#404040] transition-colors hover:bg-[#F5F3EE]"
              >
                <ExternalLink size={12} />
                View Transcript
              </a>
            )}
          </div>
          )}

        </div>

        {/* Re-call is secondary when a scorecard exists, so keep it collapsed
            until the recruiter explicitly wants to place another call. */}
        {!readOnly && !queued && !active && (
          <Accordion
            type="single"
            collapsible
            defaultValue={done ? undefined : "call-actions"}
            className="rounded-xl border border-[#E8E5DF] px-4"
          >
            <AccordionItem value="call-actions">
              <AccordionTrigger className="py-3">
                <span className="flex min-w-0 items-center gap-2">
                  <PhoneIcon />
                  <span>Call candidate again</span>
                  {phoneValue && (
                    <span className="truncate text-xs font-normal text-[#737373]">{phoneValue}</span>
                  )}
                </span>
              </AccordionTrigger>
              <AccordionContent>
                {missingResumeReason ? (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-700">{missingResumeReason}</p>
                    {canWrite && callButtons(true)}
                  </div>
                ) : voiceReady ? (
                  scheduling
                    ? scheduler()
                    : <div className="space-y-2">
                        {!canPlaceCall && candidate?.reason && <p className="text-xs text-amber-700">{candidate.reason}</p>}
                        {phoneEditor}
                        {canWrite && callButtons(true)}
                      </div>
                ) : (
                  <p className="rounded-xl bg-[#F5F3EE] px-4 py-3 text-xs text-[#737373]">
                    This previous interview remains available, but the voice round must be configured before calling again.
                  </p>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {done && (

          <VoiceScorecardDetails
            screeningId={screeningId}
            callId={latestCall.id}
            durationSeconds={latestCall.duration_seconds}
          />
        )}

        {done && (
          <Accordion type="single" collapsible className="rounded-xl border border-[#E8E5DF] px-4">
            <AccordionItem value="call-details">
              <AccordionTrigger className="py-3">Call details</AccordionTrigger>
              <AccordionContent>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Completed</dt>
                    <dd className="mt-0.5 text-xs text-[#404040]">
                      {latestCall.ended_at
                        ? new Date(latestCall.ended_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
                        : "Not available"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Duration</dt>
                    <dd className="mt-0.5 text-xs text-[#404040]">{duration ?? "Not available"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Attempt</dt>
                    <dd className="mt-0.5 text-xs text-[#404040]">{latestCall.attempt_no}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Interview</dt>
                    <dd className="mt-0.5 text-xs text-[#404040]">
                      {latestCall.is_partial ? "Partial" : "Completed"}
                      {interruptionLabel(latestCall.interruption_stage) && (
                        <span className="text-[#737373]"> · {interruptionLabel(latestCall.interruption_stage)}</span>
                      )}
                    </dd>
                  </div>
                  {latestCall.is_partial && (latestCall.questions_remaining ?? 0) > 0 && (
                    <div>
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Questions remaining</dt>
                      <dd className="mt-0.5 text-xs text-[#404040]">{latestCall.questions_remaining}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-[#A3A3A3]">Recording</dt>
                    <dd className="mt-0.5 text-xs text-[#404040]">{recordingLabel(latestCall.recording_status)}</dd>
                  </div>
                </dl>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        <InterruptionNotice call={latestCall} />

        {/* Moving an existing booking: the picker replaces the summary row, so
            the recruiter is never looking at the old time while editing it. */}
        {canWrite && queued && scheduling && movingCallId && (
          <div className="bg-[#F5F3EE] rounded-xl px-4 py-3">{scheduler()}</div>
        )}

        {queued && !(scheduling && movingCallId) && (
          <div className="flex items-center justify-between gap-2 bg-[#F5F3EE] rounded-xl px-4 py-3">
            <span className="text-xs text-[#404040]">
              {latestCall.scheduled_at
                ? `${latestCall.rescheduled_by_candidate ? "Candidate requested a callback for" : "Scheduled for"} ${new Date(latestCall.scheduled_at).toLocaleString()}`
                : "Waiting to place the call"}
              {latestCall.rescheduled_by_candidate && latestCall.reschedule_requested_time && (
                <span className="text-[#737373]"> (&ldquo;{latestCall.reschedule_requested_time}&rdquo;)</span>
              )}
              {latestCall.rescheduled_by_candidate && (latestCall.reschedule_no ?? 0) >= 2 && (
                // The cap is 2: after this the agent stops offering a booking,
                // so HR needs to know the automatic retries are exhausted.
                <span className="block mt-0.5 text-[11px] font-medium text-amber-700">
                  Final reschedule. If they miss this one the assistant will not book another.
                </span>
              )}
            </span>
            {canWrite && (
              <div className="flex shrink-0 items-center gap-3">
                <button
                  onClick={() => openReschedule(latestCall)}
                  disabled={busy}
                  className="text-xs font-medium text-[#404040] hover:text-[#0F0F0F] hover:underline disabled:opacity-50"
                >
                  Change time
                </button>
                <span className="h-3 w-px bg-[#E8E5DF]" />
                <button
                  onClick={() => cancelMut.mutate(latestCall.id)}
                  disabled={busy}
                  className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                >
                  {cancelMut.isPending ? "Cancelling…" : "Cancel"}
                </button>
              </div>
            )}
          </div>
        )}

        {active && (
          <div className="bg-[#F5F3EE] rounded-xl px-4 py-3">
            <p className="text-xs text-[#404040] leading-relaxed">
              The interview is running. This updates automatically when it finishes.
            </p>
          </div>
        )}
      </div>
    );
  }


  // ! change the api resoponse ask for isElliblity and reason for this candidate
  // // ── No call yet ──────────────────────────────────────────────────────────
  // if (!isShortlisted && (candidate?.reason === "no_phone"  || (candidate == null && !latestCall) ) ) {
  //   // Not callable: either no phone, or the candidate isn't Shortlisted (the
  //   // /candidates endpoint only lists Shortlisted candidates).
  //   const msg = candidate?.reason === "no_phone"
  //     ? "No phone number on file for this candidate, so they can't be called."
  //     : "Move this candidate to the Shortlisted stage to run a voice interview.";
  //   return (
  //     <div className="space-y-4">
  //       <div className="flex items-center gap-2">
  //         <span className="text-[#404040]"><PhoneIcon size={14} /></span>
  //         <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide">Voice Screening</p>
  //       </div>
  //       <div className="bg-[#F5F3EE] rounded-xl p-4">
  //         <p className="text-xs text-[#404040] leading-relaxed">{msg}</p>
  //       </div>
  //     </div>
  //   );
  // }

  // Callable / recall, no active call.
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-[#404040]"><PhoneIcon size={14} /></span>
        <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide">Voice Screening</p>
        {candidateFetching && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#A3A3A3]">
            <Loader2 size={11} className="animate-spin" /> Updating…
          </span>
        )}
      </div>
      <div className="bg-[#F5F3EE] rounded-xl p-4">
        <p className="text-xs text-[#404040] leading-relaxed">
          {readOnly ? "No voice interview has been started for this candidate." : "Run an AI phone interview with this candidate."}
        </p>
      </div>
      {!canPlaceCall && (
        <div className="space-y-1.5">
          <p className="text-xs text-amber-700">
            {missingResumeReason ?? candidate?.reason ?? "This candidate cannot be called right now."}
          </p>
          {!readOnly && candidate?.reason_code === "outside_calling_window" && (
            <Link
              to="/screenings/$id/voice"
              params={{ id: screeningId }}
              className="inline-flex text-xs font-semibold text-[#404040] underline decoration-[#A3A3A3] underline-offset-2 hover:text-[#0F0F0F]"
            >
              {canWrite ? "Change calling hours" : "View calling hours"} →
            </Link>
          )}
        </div>
      )}
      {missingResumeReason && canWrite && callButtons()}
      {!missingResumeReason && (canScheduleCall || canSupplyPhone) && !readOnly && (
        scheduling && canWrite
          ? scheduler()
          : <div className="space-y-2">
              {phoneEditor}
              {canWrite && canScheduleCall && callButtons(candidate?.reason_code === "recall")}
            </div>
      )}
    </div>
  );
}
