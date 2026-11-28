import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch as useRouteSearch } from "@tanstack/react-router";
import { ApiError } from "@/lib/api";
import { useScreeningsQuery } from "@/modules/screening/hooks/screening/queries/ListScreenings";
import {
  createSearch, talentSearchKeys, useAnswer, useChat, useCoverage, useDeleteProspect, usePool, useResults, useRunSearch,
  useSampleResults, useSearch, useSkipCalibration, useStartSample, useUpdateSpec, useVerdict,
} from "../api";
import {
  DEFAULT_TARGET, MAX_POLL_MS, SPEC_CHANGED_NOTICE, chatPayload, finishedRun, poolEntryToResult, providerNotice,
} from "../logic";
import type { ChatMessage, ClarifyingQuestion, JobOption, PoolEntry, SearchResult } from "../types";
import { CalibrationList } from "../components/CalibrationList";
import { CoveragePanel } from "../components/CoveragePanel";
import { IntakeChat } from "../components/IntakeChat";
import { ProspectDrawer } from "../components/ProspectDrawer";
import { PoolTable } from "../components/PoolTable";
import { QuestionCards } from "../components/QuestionCards";
import { ResultsTable } from "../components/ResultsTable";
import { RunBar } from "../components/RunBar";
import { SpecChips } from "../components/SpecChips";

const PROGRESS_STEPS = ["Searching 2 sources", "Removing duplicates", "Ranking the best matches"];
const FULL_RUN_STATUSES = ["running", "completed", "stopped_no_credits", "done"];

function errorText(e: unknown) {
  if (e instanceof ApiError && e.status === 404) return "Candidate search is not enabled for this account yet.";
  return e instanceof Error ? e.message : "Something went wrong. Please try again.";
}

function openQuestionOf(status: string | undefined, chat: ChatMessage[]): ClarifyingQuestion | null {
  if (status !== "questions") return null;
  return chat[chat.length - 1]?.question ?? null;
}

export default function TalentSearchPage() {
  const { id } = useRouteSearch({ strict: false }) as { id?: string };
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [open, setOpen] = useState<SearchResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [sentText, setSentText] = useState<string | null>(null);
  const [runSlotOpen, setRunSlotOpen] = useState(false);
  const [jobChoice, setJobChoice] = useState("");
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [specChanged, setSpecChanged] = useState(false);

  const [pollUntil, setPollUntil] = useState<number | undefined>(undefined);
  const [pollingStopped, setPollingStopped] = useState(false);
  const search = useSearch(id, pollUntil);
  const s = search.data;
  const sampled = s?.status === "sampled";
  const fullRun = !!s && FULL_RUN_STATUSES.includes(s.status);
  const results = useResults(id, fullRun);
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
  const poolJobId = s?.screening_id ?? "";
  const pool = usePool(fullRun ? poolJobId : undefined);

  const qc = useQueryClient();
  const previousStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (id && finishedRun(previousStatus.current, s?.status)) {
      qc.invalidateQueries({ queryKey: talentSearchKeys.results(id) });
      qc.invalidateQueries({ queryKey: talentSearchKeys.coverage(id) });
      qc.invalidateQueries({ queryKey: ["talent-search", "pool"] });
    }
    if (s?.status === "sampling" && previousStatus.current !== "sampling") {
      setPollUntil(Date.now() + MAX_POLL_MS);
      setPollingStopped(false);
    }
    previousStatus.current = s?.status;
  }, [id, s?.status, qc]);

  useEffect(() => {
    if (!pollUntil || s?.status !== "sampling") return;
    const timer = setTimeout(() => setPollingStopped(true), Math.max(0, pollUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [pollUntil, s?.status]);

  useEffect(() => {
    if (s?.status !== "sampling") { setProgress(0); return; }
    const timer = setInterval(() => setProgress((p) => Math.min(p + 1, PROGRESS_STEPS.length - 1)), 4000);
    return () => clearInterval(timer);
  }, [s?.status]);

  const send = (text: string) => {
    setSentText(text);
    chat.mutate(chatPayload(text, !!id), {
      onSuccess: (data) => {
        if (!id) navigate({ to: "/talent-search", search: { id: data.search.id } as never });
      },
    });
  };

  const uploadJd = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const created = await createSearch({ file });
      navigate({ to: "/talent-search", search: { id: created.id } as never });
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

  const startOver = () => {
    setOpen(null); setRunSlotOpen(false); setSpecChanged(false); setSentText(null); chat.reset();
    navigate({ to: "/talent-search", search: {} as never });
  };

  const history: ChatMessage[] = [
    ...(s?.chat ?? []),
    ...(chat.isPending && sentText ? [{ role: "user" as const, text: sentText.length > 500 ? "Job description attached" : sentText }] : []),
  ];
  const legacyQuestions = s?.status === "questions" && s.chat.length === 0;
  const inIntake = !id || s?.status === "draft" || s?.status === "questions";
  const locked = s?.status === "sampling" || s?.status === "running" || s?.status === "searching";
  const calibrated = !!s && (s.calibration_skipped || s.verdicts_given >= 3);
  const mutationError = chat.error ?? uploadError ?? updateSpec.error ?? startSample.error ?? skip.error ?? verdict.error ?? run.error;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F0F0F]">Find candidates</h1>
          <p className="text-sm text-[#737373]">Describe the role or upload a job description. We search professional profiles and rank the best matches.</p>
        </div>
        {id && <button type="button" onClick={startOver} className="text-sm underline text-[#5C5C5C]">New search</button>}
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
          onSave={(spec) => updateSpec.mutate(spec, { onSuccess: () => { if (sampled) setSpecChanged(true); } })}
          onSearch={(spec) => updateSpec.mutate(spec, { onSuccess: () => { setRunSlotOpen(false); setSpecChanged(false); startSample.mutate(); } })}
        />
      )}
      {sampled && specChanged && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">{SPEC_CHANGED_NOTICE}</p>}
      {mutationError && !chat.error && !uploadError && <p className="text-sm text-red-600">{errorText(mutationError)}</p>}

      {s?.status === "sampling" && (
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
          {calibrated && runSlotOpen && !specChanged && (
            <RunBar
              jobs={jobs} jobId={jobChoice} target={target} search={s} pending={run.isPending}
              error={run.error ? errorText(run.error) : null}
              onJob={setJobChoice} onTarget={setTarget}
              onStart={() => run.mutate({ screeningId: jobChoice, targetCount: target })}
            />
          )}
        </>
      )}

      {fullRun && s && (
        <section className="space-y-4">
          <RunBar
            jobs={jobs} jobId={poolJobId} target={s.target_count} search={s} pending={run.isPending} error={null} locked
            onJob={() => {}} onTarget={() => {}} onStart={() => {}}
          />
          {s.test_mode && <CoveragePanel coverage={coverage.data} />}
          {s.empty_hint && <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">{s.empty_hint}</p>}
          {results.data && results.data.length > 0 && (
            <>
              <p className="text-sm text-[#737373]">{results.data.length} best matches, ranked</p>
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

      {fullRun && poolJobId && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#0F0F0F]">
            Candidate pool{jobs.find((j) => j.id === poolJobId) ? `: ${jobs.find((j) => j.id === poolJobId)?.title}` : ""}
          </h2>
          {pool.error && <p className="text-sm text-red-600">{errorText(pool.error)}</p>}
          {pool.data && <PoolTable entries={pool.data} onOpen={openPoolEntry} />}
        </section>
      )}

      <ProspectDrawer
        result={open} mustHaves={s?.spec.must_have_skills ?? []} showRaw={!!s?.test_mode} onClose={() => setOpen(null)}
        onForget={forget} forgetting={deleteProspect.isPending}
        forgetError={deleteProspect.error ? errorText(deleteProspect.error) : null}
      />
    </div>
  );
}
