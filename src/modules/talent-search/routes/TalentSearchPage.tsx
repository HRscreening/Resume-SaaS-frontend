import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch as useRouteSearch } from "@tanstack/react-router";
import { useScreeningsQuery } from "@/modules/screening/hooks/screening/queries/ListScreenings";
import {
  createSearch, talentSearchKeys, useAnswer, useChat, useCoverage, useDeleteProspect, usePool, useResults, useRunSearch,
  useSampleResults, useSearch, useSkipCalibration, useStartSample, useUpdateSpec, useVerdict,
} from "../api";
import {
  CAPPED_STATUSES, DEFAULT_TARGET, MAX_POLL_MS, SPEC_CHANGED_NOTICE, STALE_NOTICE, actionErrorText, chatPayload, errorText,
  finishedRun, isStale, poolEntryToResult, providerNotice, staleAt, verdictsDiscarded,
} from "../logic";
import { landingPoolJobId, type LandingPick } from "../pool";
import type { ChatMessage, ClarifyingQuestion, JobOption, PoolEntry, SearchResult } from "../types";
import { EMPTY_FILTERS, type ResultFilters as Filters } from "../metrics";
import { ResultFilters } from "../components/ResultFilters";
import { CalibrationList } from "../components/CalibrationList";
import { CoveragePanel } from "../components/CoveragePanel";
import { IntakeChat } from "../components/IntakeChat";
import { JobPoolPicker } from "../components/JobPoolPicker";
import { ProspectDrawer } from "../components/ProspectDrawer";
import { PoolSection } from "../components/PoolSection";
import { QuestionCards } from "../components/QuestionCards";
import { ResultsTable } from "../components/ResultsTable";
import { RunBar } from "../components/RunBar";
import { SpecChips } from "../components/SpecChips";

const PROGRESS_STEPS = ["Searching 2 sources", "Removing duplicates", "Ranking the best matches"];
const FULL_RUN_STATUSES = ["running", "completed", "stopped_no_credits", "done"];

function openQuestionOf(status: string | undefined, chat: ChatMessage[]): ClarifyingQuestion | null {
  if (status !== "questions") return null;
  return chat[chat.length - 1]?.question ?? null;
}

export default function TalentSearchPage() {
  const { id, job: jobParam } = useRouteSearch({ strict: false }) as { id?: string; job?: string };
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [open, setOpen] = useState<SearchResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [sentText, setSentText] = useState<string | null>(null);
  const [runSlotOpen, setRunSlotOpen] = useState(false);
  // null until the user picks: the run bar is prefilled from the search's last run.
  const [jobChoice, setJobChoice] = useState<string | null>(null);
  const [targetChoice, setTargetChoice] = useState<number | null>(null);
  const [landingPick, setLandingPick] = useState<LandingPick | null>(null);
  const [, setStaleTick] = useState(0);

  const [pollUntil, setPollUntil] = useState<number | undefined>(undefined);
  const [pollingStopped, setPollingStopped] = useState(false);
  const search = useSearch(id, pollUntil);
  const s = search.data;
  const stale = isStale(s?.status, s?.updated_at, Date.now());
  const sampled = s?.status === "sampled";
  const fullRun = !!s && FULL_RUN_STATUSES.includes(s.status);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const results = useResults(id, fullRun, filters);
  const sample = useSampleResults(id, sampled);
  const coverage = useCoverage(id, fullRun && !!s?.test_mode);
  const chat = useChat(id);
  const answer = useAnswer(id);
  const updateSpec = useUpdateSpec(id);
  const startSample = useStartSample(id);
  const skip = useSkipCalibration(id);
  const verdict = useVerdict(id);
  const run = useRunSearch(id);
  const deleteProspect = useDeleteProspect();
  const jobsQuery = useScreeningsQuery({ type: "Active" });
  const jobs: JobOption[] = (jobsQuery.data ?? []).map((j) => ({ id: j.id, title: j.title }));
  const runJob = jobChoice ?? jobParam ?? s?.screening_id ?? "";
  const runTarget = targetChoice ?? (s?.target_count || DEFAULT_TARGET);
  // On a search, the Pool of the job it last filled, whatever its status; on the landing page, the picked job's.
  const poolJobId = landingPoolJobId({ searchId: id, searchJob: s?.screening_id ?? null, pick: landingPick, jobParam });
  const pool = usePool(poolJobId || undefined);

  const qc = useQueryClient();
  const previousStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (id && finishedRun(previousStatus.current, s?.status)) {
      qc.invalidateQueries({ queryKey: talentSearchKeys.results(id) });
      qc.invalidateQueries({ queryKey: talentSearchKeys.coverage(id) });
      qc.invalidateQueries({ queryKey: ["talent-search", "pool"] });
    }
    if (s?.status && CAPPED_STATUSES.includes(s.status) && previousStatus.current !== s.status) {
      setPollUntil(Date.now() + MAX_POLL_MS);
      setPollingStopped(false);
    }
    previousStatus.current = s?.status;
  }, [id, s?.status, qc]);

  useEffect(() => {
    if (!pollUntil || !s?.status || !CAPPED_STATUSES.includes(s.status)) return;
    const timer = setTimeout(() => setPollingStopped(true), Math.max(0, pollUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [pollUntil, s?.status]);

  // Polling may have stopped before the search went stale, so re-render at that moment.
  useEffect(() => {
    const at = staleAt(s?.status, s?.updated_at);
    if (at === null || at <= Date.now()) return;
    const timer = setTimeout(() => setStaleTick((t) => t + 1), at - Date.now());
    return () => clearTimeout(timer);
  }, [s?.status, s?.updated_at]);

  // The Pool grows while a run adds people, so it refreshes with every new found_count.
  const previousFound = useRef<number | undefined>(undefined);
  useEffect(() => {
    const found = s?.found_count;
    if (poolJobId && previousFound.current !== undefined && found !== previousFound.current) {
      qc.invalidateQueries({ queryKey: talentSearchKeys.pool(poolJobId) });
    }
    previousFound.current = found;
  }, [s?.found_count, poolJobId, qc]);

  useEffect(() => { setJobChoice(null); setTargetChoice(null); setFilters(EMPTY_FILTERS); }, [id]);

  useEffect(() => {
    if (s?.status !== "sampling") { setProgress(0); return; }
    const timer = setInterval(() => setProgress((p) => Math.min(p + 1, PROGRESS_STEPS.length - 1)), 4000);
    return () => clearInterval(timer);
  }, [s?.status]);

  const send = (text: string) => {
    setSentText(text);
    chat.mutate(chatPayload(text, !!id), {
      onSuccess: (data) => {
        setUploadError(null);
        if (!id) navigate({ to: "/talent-search", search: { id: data.search.id, job: jobParam } as never });
      },
    });
  };

  const uploadJd = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const created = await createSearch({ file });
      navigate({ to: "/talent-search", search: { id: created.id, job: jobParam } as never });
    } catch (e) {
      setUploadError(errorText(e));
    } finally {
      setUploading(false);
    }
  };

  const openPoolEntry = (entry: PoolEntry) =>
    setOpen(results.data?.find((r) => r.prospect_id === entry.prospect_id) ?? poolEntryToResult(entry));

  const forget = (prospectId: string) =>
    deleteProspect.mutate(prospectId, { onSuccess: () => setOpen(null) });

  const closeDrawer = () => { setOpen(null); deleteProspect.reset(); };

  const startRun = (targetCount: number) => run.mutate({ screeningId: runJob, targetCount });

  const startOver = () => {
    setOpen(null); setRunSlotOpen(false); setSentText(null); setUploadError(null); chat.reset();
    navigate({ to: "/talent-search", search: {} as never });
  };

  const history: ChatMessage[] = [
    ...(s?.chat ?? []),
    ...(chat.isPending && sentText ? [{ role: "user" as const, text: sentText.length > 500 ? "Job description attached" : sentText }] : []),
  ];
  const legacyQuestions = s?.status === "questions" && s.chat.length === 0;
  const inIntake = !id || s?.status === "draft" || s?.status === "questions";
  const inFlight = s?.status === "sampling" || s?.status === "running" || s?.status === "searching";
  const locked = inFlight && !stale;
  const staleSample = stale && s?.status !== "running";
  const calibrated = !!s && (s.calibration_skipped || s.verdicts_given >= 3);
  const discarded = sampled && !!s && verdictsDiscarded(sample.data ?? [], s.verdicts_given, s.calibration_skipped);
  const sampleRunBar = !!s && calibrated && ((sampled && runSlotOpen) || staleSample);
  const runBarShown = sampleRunBar || fullRun;
  // Run errors show in the run bar itself; every other action error shows here, on its own.
  const actionError = actionErrorText([updateSpec.error, startSample.error, skip.error, verdict.error, runBarShown ? null : run.error]);
  const runBarProps = {
    jobs, jobId: runJob, target: runTarget, pending: run.isPending, error: run.error ? errorText(run.error) : null, stale,
    onJob: setJobChoice, onTarget: setTargetChoice, onStart: startRun,
  };

  const poolTitle = jobs.find((j) => j.id === poolJobId)?.title;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F0F0F]">Find candidates</h1>
          <p className="text-sm text-[#737373]">Describe the role or upload a job description. We search professional profiles and rank the best matches.</p>
        </div>
        <div className="flex items-center gap-4">
          {!id && <Link to={"/talent-search/quality" as never} className="text-sm underline text-[#5C5C5C]">Data quality</Link>}
          {id && <button type="button" onClick={startOver} className="text-sm underline text-[#5C5C5C]">New search</button>}
        </div>
      </header>

      {id && search.isLoading && <p className="text-sm text-[#737373]">Loading…</p>}
      {id && search.error && <p className="text-sm text-red-600">{errorText(search.error)}</p>}

      {inIntake && !legacyQuestions && (
        <IntakeChat
          messages={history}
          openQuestion={openQuestionOf(s?.status, s?.chat ?? [])}
          pending={chat.isPending}
          error={chat.error ? errorText(chat.error) : uploadError}
          onSend={send}
          onUploadJd={id ? undefined : uploadJd}
          uploading={uploading}
        />
      )}

      {legacyQuestions && s && (
        <section className="rounded-2xl border border-[#E5E3DF] bg-white p-5">
          <QuestionCards questions={s.questions} submitting={answer.isPending} onSubmit={(a) => answer.mutate(a)} />
          {answer.error && <p className="mt-3 text-sm text-red-600">{errorText(answer.error)}</p>}
        </section>
      )}

      {s?.spec?.role_title && (
        <SpecChips
          key={`${s.id}-${locked ? "locked" : "edit"}-${JSON.stringify(s.spec)}`}
          spec={s.spec}
          saving={updateSpec.isPending}
          searching={startSample.isPending || locked}
          searchLabel={sampled ? "Preview again" : "Preview 10 profiles"}
          onSave={(spec) => updateSpec.mutate(spec)}
          onSearch={(spec) => updateSpec.mutate(spec, { onSuccess: () => { setRunSlotOpen(false); startSample.mutate(); } })}
        />
      )}
      {discarded && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{SPEC_CHANGED_NOTICE}</p>}
      {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}

      {stale && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{STALE_NOTICE}</p>}

      {s && CAPPED_STATUSES.includes(s.status) && !stale && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E5E3DF] bg-white p-5 text-sm">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#C85A17] border-t-transparent" />
          <span>{pollingStopped ? "This is taking longer than usual. Refresh the page to check again." : `${PROGRESS_STEPS[progress]}…`}</span>
        </div>
      )}

      {s?.status === "failed" && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{s.error ?? "The search failed. Please try again."}</p>}

      {sampled && s && (
        <>
          {providerNotice(s.provider_status) && (
            <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{providerNotice(s.provider_status)}</p>
          )}
          {s.empty_hint && <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">{s.empty_hint}</p>}
          {sample.data && sample.data.length > 0 && (
            <CalibrationList
              results={sample.data}
              verdictsGiven={s.verdicts_given}
              skipped={s.calibration_skipped}
              busy={verdict.isPending || skip.isPending}
              onVerdict={(r, v, reason) => verdict.mutate({ resultId: r.id, verdict: v, reason })}
              onOpen={setOpen}
              onSkip={() => skip.mutate()}
              onStartRun={() => setRunSlotOpen(true)}
            />
          )}
        </>
      )}

      {sampleRunBar && s && <RunBar key={s.id} {...runBarProps} search={s} />}

      {fullRun && s && (
        <section className="space-y-4">
          <RunBar key={s.id} {...runBarProps} search={s} />
          {s.test_mode && <CoveragePanel coverage={coverage.data} />}
          {s.empty_hint && <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">{s.empty_hint}</p>}
          <ResultFilters filters={filters} mustHaves={s.spec.must_have_skills} onChange={setFilters} />
          {results.error && <p role="alert" className="text-sm text-red-600">{errorText(results.error)}</p>}
          {results.data && results.data.length === 0 && filters !== EMPTY_FILTERS && (
            <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">No candidates match these filters.</p>
          )}
          {results.data && results.data.length > 0 && (
            <>
              <p className="text-sm text-[#737373]">{results.data.length} best matches</p>
              <ResultsTable
                results={results.data}
                mustHaves={s.spec.must_have_skills}
                onOpen={setOpen}
                onVerdict={(r, v) => verdict.mutate({ resultId: r.id, verdict: v })}
              />
            </>
          )}
        </section>
      )}

      {!id && jobs.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-5">
          <JobPoolPicker jobs={jobs} jobId={poolJobId} onJob={(job) => { setLandingPick({ param: jobParam, job }); setOpen(null); }} />
        </section>
      )}

      {poolJobId && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#0F0F0F]">
            Candidate pool{poolTitle ? `: ${poolTitle}` : ""}
          </h2>
          {pool.error && <p className="text-sm text-red-600">{errorText(pool.error)}</p>}
          {pool.data && (
            <PoolSection
              screeningId={poolJobId} entries={pool.data} onOpen={openPoolEntry}
              onMoreCandidates={() => { setOpen(null); navigate({ to: "/talent-search", search: { job: poolJobId } as never }); }}
            />
          )}
        </section>
      )}

      <ProspectDrawer
        result={open} mustHaves={id ? s?.spec.must_have_skills ?? [] : []} showRaw={!!id && !!s?.test_mode} onClose={closeDrawer}
        onForget={forget} forgetting={deleteProspect.isPending}
        forgetError={deleteProspect.error ? errorText(deleteProspect.error) : null}
      />
    </div>
  );
}
