import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useScreeningsQuery } from "@/modules/screening/hooks/screening/queries/ListScreenings";
import {
  talentSearchKeys, useCoverage, useDeleteProspect, usePool, useResults, useRunSearch, useSampleResults, useSearch,
  useSkipCalibration, useStopSequence, useVerdict,
} from "../api";
import { candidatesOpen, specSummaryLine } from "../flow";
import {
  CAPPED_STATUSES, DEFAULT_TARGET, MAX_POLL_MS, SPEC_CHANGED_NOTICE, STALE_NOTICE, actionErrorText, errorText,
  finishedRun, isStale, providerNotice, staleAt, verdictsDiscarded,
} from "../logic";
import type { JobOption, SearchResult } from "../types";
import { EMPTY_FILTERS, type ResultFilters as Filters } from "../metrics";
import { ResultFilters } from "../components/ResultFilters";
import { CalibrationList } from "../components/CalibrationList";
import { CoveragePanel } from "../components/CoveragePanel";
import { ProspectDrawer } from "../components/ProspectDrawer";
import { ResultsTable } from "../components/ResultsTable";
import { RunBar } from "../components/RunBar";

const route = getRouteApi("/app-layout/talent-search/$id/candidates");
const PROGRESS_STEPS = ["Searching 2 sources", "Removing duplicates", "Ranking the best matches"];
const FULL_RUN_STATUSES = ["running", "completed", "stopped_no_credits", "done"];

export default function CandidatesPage() {
  const { id } = route.useParams();
  const { job: jobParam } = route.useSearch();
  const navigate = useNavigate();
  const [open, setOpen] = useState<SearchResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [runSlotOpen, setRunSlotOpen] = useState(false);
  // "Start full run" opens the job picker below a long sample list, so it is scrolled into view.
  const runBarRef = useRef<HTMLDivElement>(null);
  // null until the user picks: the run bar is prefilled from the search's last run.
  const [jobChoice, setJobChoice] = useState<string | null>(null);
  const [targetChoice, setTargetChoice] = useState<number | null>(null);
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
  const skip = useSkipCalibration(id);
  const verdict = useVerdict(id);
  const run = useRunSearch(id);
  const deleteProspect = useDeleteProspect();
  const jobsQuery = useScreeningsQuery({ type: "Active" });
  const jobs: JobOption[] = (jobsQuery.data ?? []).map((j) => ({ id: j.id, title: j.title }));
  const runJob = jobChoice ?? jobParam ?? s?.screening_id ?? "";
  const runTarget = targetChoice ?? (s?.target_count || DEFAULT_TARGET);
  // The Pool of the job this search last filled, whatever its status.
  const poolJobId = s?.screening_id ?? jobParam ?? "";
  const pool = usePool(poolJobId || undefined);
  const stopOutreach = useStopSequence(poolJobId || undefined);
  const openOutreach = pool.data?.find((e) => e.prospect_id === open?.prospect_id)?.outreach ?? null;

  const qc = useQueryClient();
  const previousStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (finishedRun(previousStatus.current, s?.status)) {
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

  const scrollToRunBar = () => runBarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  // First click: the picker mounts after this render, so scroll once it exists.
  useEffect(() => { if (runSlotOpen) scrollToRunBar(); }, [runSlotOpen]);

  // Nothing to show before the JD is approved, or once it changed since approval.
  useEffect(() => {
    if (s && !candidatesOpen(s)) navigate({ to: "/talent-search/$id", params: { id }, search: jobParam ? { job: jobParam } : {}, replace: true });
  }, [s, id, jobParam, navigate]);

  if (search.isError) {
    return (
      <div className="mx-auto max-w-xl space-y-3 p-8">
        <p className="text-sm text-red-600">{errorText(search.error)}</p>
        <Link to="/talent-search" className="text-sm font-medium text-[#C85A17]">Start a new search</Link>
      </div>
    );
  }
  if (!s || !candidatesOpen(s)) return <div className="p-8 text-sm text-[#737373]">Loading…</div>;

  const closeDrawer = () => { setOpen(null); deleteProspect.reset(); stopOutreach.reset(); };
  const forget = (prospectId: string) => deleteProspect.mutate(prospectId, { onSuccess: () => setOpen(null) });

  const staleSample = stale && s.status !== "running";
  const calibrated = s.calibration_skipped || s.verdicts_given >= 3;
  const discarded = sampled && verdictsDiscarded(sample.data ?? [], s.verdicts_given, s.calibration_skipped);
  const sampleRunBar = calibrated && ((sampled && runSlotOpen) || staleSample);
  const runBarShown = sampleRunBar || fullRun;
  // Run errors show in the run bar itself; every other action error shows here, on its own.
  const actionError = actionErrorText([skip.error, verdict.error, runBarShown ? null : run.error]);
  const runBarProps = {
    jobs, jobId: runJob, target: runTarget, pending: run.isPending, error: run.error ? errorText(run.error) : null, stale,
    newJobTitle: s.screening_id ? undefined : (s.jd_structured?.job_title || s.spec.role_title || "this search"),
    onJob: setJobChoice, onTarget: setTargetChoice, onStart: (targetCount: number) => run.mutate({ screeningId: runJob, targetCount }),
  };
  const summary = specSummaryLine(s.spec);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F0F0F]">{s.spec.role_title || "Candidates"}</h1>
          {summary && <p className="text-sm text-[#737373]">{summary}</p>}
        </div>
        <Link to="/talent-search/$id" params={{ id }} search={jobParam ? { job: jobParam } : {}} className="text-sm underline text-[#5C5C5C]">
          Back to JD
        </Link>
      </header>

      {discarded && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{SPEC_CHANGED_NOTICE}</p>}
      {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
      {stale && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{STALE_NOTICE}</p>}

      {CAPPED_STATUSES.includes(s.status) && !stale && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E5E3DF] bg-white p-5 text-sm">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#C85A17] border-t-transparent" />
          <span>{pollingStopped ? "This is taking longer than usual. Refresh the page to check again." : `${PROGRESS_STEPS[progress]}…`}</span>
        </div>
      )}

      {s.status === "failed" && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{s.error ?? "The search failed. Please try again."}</p>}

      {sampled && (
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
              busy={skip.isPending}
              onVerdict={(r, v, reason) => verdict.mutate({ resultId: r.id, verdict: v, reason })}
              onOpen={setOpen}
              onSkip={() => skip.mutate()}
              onStartRun={() => { setRunSlotOpen(true); scrollToRunBar(); }}
            />
          )}
        </>
      )}

      {sampleRunBar && (
        <div ref={runBarRef} className="scroll-mt-6">
          <RunBar key={s.id} {...runBarProps} search={s} />
        </div>
      )}

      {fullRun && (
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

      {poolJobId && (
        <Link to="/talent-search/pool" search={{ job: poolJobId, from: id }} className="inline-block text-sm font-medium text-[#C85A17] underline">
          Open candidate pool{pool.data ? ` (${pool.data.length})` : ""}
        </Link>
      )}

      <ProspectDrawer
        result={open} mustHaves={s.spec.must_have_skills} showRaw={!!s.test_mode} onClose={closeDrawer}
        onForget={forget} forgetting={deleteProspect.isPending}
        forgetError={deleteProspect.error ? errorText(deleteProspect.error) : null}
        outreach={openOutreach} onStopOutreach={(enrollmentId) => stopOutreach.mutate(enrollmentId)}
        stoppingOutreach={stopOutreach.isPending} stopOutreachError={stopOutreach.error ? errorText(stopOutreach.error) : null}
      />
    </div>
  );
}
