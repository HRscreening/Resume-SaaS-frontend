import { voiceConfigSchema } from "@/lib/voiceConfigSchema";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import { CountryCodeSelect } from "@/components/ui/CountryCodeSelect";
import { BackLink } from "@/components/layout/BackLink";
import {
  getScreening,
  getVoiceConfig,
  saveVoiceConfig,
  generateQuestionPlan,
} from "@/lib/api";
import type {
  Rubric, VoiceConfig, QuestionPlanItem, QualificationConfig, InterviewDepth,
} from "@/types";
import { truncate } from "@/lib/utils";
import { useAccount } from "@/hooks/useAccount";
import { useProfile } from "@/hooks/useProfile";

const DEFAULT_CONFIG: VoiceConfig = {
  // True because the enable toggle below is hidden: saving the round IS what
  // enables it. Left at false, a recruiter who configures the round manually
  // saves enabled:false with no control to change it, and every call is
  // refused with "voice round not ready" (service.py trigger_calls).
  //
  // Matches DEFAULT_VOICE_CONFIG on the server, which the AI-generate path
  // already uses. The two disagreed, so whether a round worked depended on
  // which button the recruiter happened to press.
  //
  // Enabling does not by itself allow calls: schema validation still requires
  // questions, a hiring company, and a job city for onsite or hybrid location checks.
  enabled: true,
  question_plan: [],
  hiring_company: "",
  voice: { accent: "us" },
  language: "en",
  // TEMPORARY (2026-07-13): default to a 24h window during testing. Restore to
  // { start: "09:00", end: "21:00" } to reinstate quiet hours. The dispatcher
  // also force-allows 24h via HIRESORT_VOICE_24H_WINDOW.
  calling_window: { start: "00:00", end: "23:59", tz: "Asia/Kolkata" },
  default_country_code: "+91",
  retry_policy: { max_attempts: 3, backoff: "exponential" },
  max_concurrent_calls_override: null,
  qualification: {
    budget_band_pct: 10, distance_threshold_km: 100, relocation_required: false,
    ask_notice: true, ask_compensation: true, ask_location: true, role_facts: [],
  },
};

// Display label for the sticky-footer summary. Keyed off InterviewDepth so
// adding a depth without adding a label here is a type error, not a silent
// "Screening" mislabel.
const DEPTH_LABEL: Record<InterviewDepth, string> = {
  screening: "Screening",
  deep_dive: "Deep dive",
  interview: "Interview",
};

const inputCls =
  "w-full h-9 px-3 border border-[#D4D4D4] rounded-lg text-sm text-[#0F0F0F] focus:outline-none focus:border-[#0F0F0F] transition-colors";
const labelCls = "block text-xs font-medium text-[#404040] mb-1";

const DEPTHS: Choice<InterviewDepth>[] = [
  {
    value: "screening",
    label: "Screening",
    lead: "3-4 quick questions",
    body: "Confirms background and basic fit. About 7 to 10 minutes. Scored mainly on whether they understand the work.",
  },
  {
    value: "deep_dive",
    label: "Deep dive",
    lead: "5-6 technical questions",
    body: "Probes real, role-level work. About 12 to 15 minutes. Scored mainly on evidence they have actually done it.",
  },
];

type LanguageVoice = "en-us" | "en-in" | "hi";

const LANGUAGE_VOICES: Choice<LanguageVoice>[] = [
  {
    value: "en-us",
    label: "English (American)",
    lead: "Default",
    body: "The agent asks your questions as written in American English.",
  },
  {
    value: "en-in",
    label: "English (Indian)",
    lead: "Familiar to candidates in India",
    body: "The agent asks your questions as written in an Indian English accent.",
  },
  {
    value: "hi",
    label: "Hindi",
    lead: "Natural Hinglish",
    body: "The agent speaks Hindi, keeping technical terms in English. Transcript is Hindi; scores and reports stay English.",
  },
];

/** Subcategory names usable as competency tags (excludes external-context). */
function interviewableCompetencies(rubric: Rubric | null): string[] {
  if (!rubric) return [];
  const out: string[] = [];
  for (const cat of rubric.categories ?? []) {
    for (const sub of cat.subcategories ?? []) {
      if ((sub as { is_external_context?: boolean }).is_external_context) continue;
      if (sub.name) out.push(sub.name);
    }
  }
  return out;
}

export default function VoiceConfigPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { canWrite } = useAccount();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: screening, isLoading: screeningLoading } = useQuery({
    queryKey: ["screening", id],
    queryFn: () => getScreening(id),
  });

  const { data: configResp, isLoading: configLoading } = useQuery({
    queryKey: ["voice-config", id],
    queryFn: () => getVoiceConfig(id),
  });

  const competencies = useMemo(
    () => interviewableCompetencies((screening?.rubric as Rubric | null) ?? null),
    [screening],
  );

  const [draft, setDraft] = useState<VoiceConfig>(DEFAULT_CONFIG);
  const [hydrated, setHydrated] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  // True when a voice round was already configured before this visit — flips
  // the page from setup copy ("Voice screening round") to edit copy, so the
  // recruiter can tell at a glance they are changing something that exists.
  const [isEditing, setIsEditing] = useState(false);

  // Hydrate once from the persisted config (or defaults) without clobbering
  // edits. Spread over DEFAULT_CONFIG so configs saved before newer fields
  // still hydrate with defaults.
  useEffect(() => {
    if (hydrated || configLoading || profileLoading) return;
    const saved = configResp?.voice_config;
    const hiringCompany =
      saved?.hiring_company?.trim() || profile?.company_name?.trim() || "";
    // The voice block is spread on its own so a round saved before the
    // accent option existed hydrates with the default rather than no accent.
    setDraft({
      ...DEFAULT_CONFIG,
      ...(saved ?? {}),
      hiring_company: hiringCompany,
      voice: { ...DEFAULT_CONFIG.voice, ...(saved?.voice ?? {}) },
    });
    setIsEditing(Boolean(saved && (saved.enabled || (saved.question_plan?.length ?? 0) > 0)));
    setHydrated(true);
  }, [hydrated, configLoading, configResp, profile, profileLoading]);

  const generateMutation = useMutation({
    mutationFn: (depth: InterviewDepth) => generateQuestionPlan(id, depth),
    onSuccess: (res) => {
      let hadFacts = false;
      setDraft((d) => {
        hadFacts = (d.qualification?.role_facts?.length ?? 0) > 0;
        return {
          ...d,
          question_plan: res.question_plan,
          // Remote role: default the location question off (HR can re-enable).
          qualification: {
            ...d.qualification,
            ask_location: res.is_remote_job ? false : (d.qualification?.ask_location ?? true),
            // Prefill shareable facts from the JD, but never overwrite a list the
            // recruiter has already curated.
            role_facts: hadFacts ? d.qualification?.role_facts : (res.role_facts ?? []),
          },
        };
      });
      toast.success(`Generated ${res.question_plan.length} questions`);
      if (!hadFacts && (res.role_facts?.length ?? 0) > 0) {
        toast.info(`Added ${res.role_facts?.length} shareable role facts from the job description`);
      }
      if (res.is_remote_job) {
        toast.info("Job looks remote: location question disabled by default");
      }
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Could not generate question plan"),
  });

  const saveMutation = useMutation({
    mutationFn: (config: VoiceConfig) => saveVoiceConfig(id, config),
    onSuccess: (res) => {
      queryClient.setQueryData(["voice-config", id], res);
      toast.success("Voice round saved");
      navigate({ to: "/screenings/$id", params: { id } });
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Could not save voice config"),
  });

  // The location stage anchors on the city: onsite/hybrid with the location
  // question (or a relocation knockout) but no city means the agent cannot say
  // where the role is. A live call shipped with exactly this hole, so it blocks
  // the save rather than warns.
  const qual = draft.qualification;
  const needsJobCity =
    (qual?.work_model === "onsite" || qual?.work_model === "hybrid") &&
    ((qual?.ask_location ?? true) || (qual?.relocation_required ?? false)) &&
    !(qual?.job_city ?? "").trim();
  const validation = voiceConfigSchema.safeParse(draft);
  const validationMessages = validation.success ? [] : validation.error.issues.map((issue) => {
    const questionIndex = issue.path[0] === "question_plan" && typeof issue.path[1] === "number" ? issue.path[1] : null;
    return questionIndex === null ? issue.message : `Question ${questionIndex + 1}: ${issue.message}`;
  });
  const saveBlockers = showValidationErrors ? [...new Set(validationMessages)] : [];
  const fieldInvalid = (...path: (string | number)[]) => showValidationErrors && !validation.success
    && validation.error.issues.some((issue) => issue.path.join(".") === path.join("."));

  function handleSave() {
    if (!canWrite || saveMutation.isPending || generateMutation.isPending) return;
    setShowValidationErrors(true);
    if (!validation.success) {
      return;
    }
    saveMutation.mutate(validation.data);
  }

  // ── Immutable question-plan editors ──────────────────────────────────────
  const updateQuestion = (idx: number, patch: Partial<QuestionPlanItem>) =>
    setDraft((d) => ({
      ...d,
      question_plan: d.question_plan.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    }));

  const removeQuestion = (idx: number) =>
    setDraft((d) => ({ ...d, question_plan: d.question_plan.filter((_, i) => i !== idx) }));

  const addQuestion = () =>
    setDraft((d) => ({
      ...d,
      question_plan: [
        ...d.question_plan,
        { text: "", competency_ref: competencies[0] ?? "", expected_signals: [] },
      ],
    }));

  const setQual = (patch: Partial<QualificationConfig>) =>
    setDraft((d) => ({ ...d, qualification: { ...(d.qualification ?? {}), ...patch } }));

  const questionSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const questionIds = draft.question_plan.map((_, idx) => `question-${idx}`);

  function handleQuestionDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = questionIds.indexOf(String(active.id));
    const newIndex = questionIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    setDraft((d) => ({
      ...d,
      question_plan: arrayMove(d.question_plan, oldIndex, newIndex),
    }));
  }

  if (screeningLoading || configLoading || profileLoading || !hydrated) {
    return <div className="p-8 text-sm text-[#737373]">Loading…</div>;
  }
  if (!screening) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#737373]">Screening not found.</p>
        <Link to="/screenings" className="text-sm underline mt-2 inline-block">Back to screenings</Link>
      </div>
    );
  }

  const coveredCount = new Set(draft.question_plan.map((q) => q.competency_ref)).size;
  // ── Readiness: what still blocks a first call, surfaced next to the action
  //    rather than discovered after clicking save.
  const stepsDone = {
    company: Boolean(draft.hiring_company?.trim()),
    questions: draft.question_plan.length > 0 && draft.question_plan.every((q) => q.text.trim() && q.competency_ref.trim()),
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-8">
      {/* Back out to the job this round belongs to. The breadcrumb below still
          shows the full hierarchy; this is the affordance people actually
          click. */}
      {/* <BackLink
        to="/screenings/$id"
        params={{ id }}
        search={{ tab: "Screening" }}
        label="screening"
        className="mb-2"
      /> */}

      {/* Breadcrumb */}
      {/* <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <Link to="/screenings" className="text-[#737373] hover:text-[#0F0F0F]">Screenings</Link>
        <span className="text-[#D4D4D4]">/</span>
        <Link to="/screenings/$id" params={{ id }} className="text-[#737373] hover:text-[#0F0F0F]">
          {truncate(screening.title, 32)}
        </Link>
        <span className="text-[#D4D4D4]">/</span>
        <span className="text-[#404040]">Voice round</span>
      </div> */}

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-[#0F0F0F] sm:text-2xl">
              {isEditing ? "Edit voice round" : "Set up voice round"}
            </h1>
            {isEditing && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                Configured
              </span>
            )}
          </div>
          <p className="text-sm text-[#737373]">
            {isEditing
              ? "This screening already has a voice round. Changes apply to the next call you place."
              : "An AI assistant phones shortlisted candidates, asks your questions, and scores the answers."}
          </p>
        </div>
      </div>

      {!canWrite && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="text-xs leading-relaxed text-amber-800">
            Read-only: you can view this voice round but not change it.
          </p>
        </div>
      )}

      <section className="mb-4 rounded-2xl border border-[#E8E5DF] bg-[#FAFAF8] p-4 sm:mb-6 sm:p-5">
        <div className="space-y-5">
          <div>
            <StepHeading n={1} title="Interview type" hint="Sets question count, depth and how answers are scored." />
            <ChoiceSelect
              ariaLabel="Interview type"
              choices={DEPTHS}
              value={draft.interview_depth ?? "screening"}
              unavailableLabel="Interview (previously saved)"
              disabled={!canWrite || saveMutation.isPending}
              onChange={(interview_depth) => {
                if (generateMutation.isPending || saveMutation.isPending) return;
                setDraft((d) => ({ ...d, interview_depth }));
                // A plan generated for the other depth is stale when the type
                // changes, so keep existing questions in sync.
                if ((draft.question_plan?.length ?? 0) > 0) {
                  generateMutation.mutate(interview_depth);
                }
              }}
            />
          </div>

          <div className="border-t border-[#E8E5DF] pt-5">
            <StepHeading
              n={2}
              title="Language and voice"
              hint="What the agent speaks, and in which voice. Applies to calls placed after you save."
            />
            <ChoiceSelect
              ariaLabel="Language"
              choices={LANGUAGE_VOICES}
              value={(draft.language ?? "en") === "hi"
                ? "hi"
                : draft.voice.accent === "in" ? "en-in" : "en-us"}
              disabled={!canWrite || saveMutation.isPending}
              onChange={(languageVoice) => {
                if (languageVoice === "hi") {
                  setDraft((d) => ({ ...d, language: "hi" }));
                } else {
                  setDraft((d) => ({
                    ...d,
                    language: "en",
                    voice: { ...d.voice, accent: languageVoice === "en-in" ? "in" : "us" },
                  }));
                }
              }}
            />
            {(draft.language ?? "en") === "hi" ? (
              <p className="mt-3 text-xs leading-relaxed text-[#737373]">
                Your questions are translated when you save. Review the Hindi below and
                edit anything that reads wrong: that wording is what the agent asks.
              </p>
            ) : null}
          </div>

          <div className="border-t border-[#E8E5DF] pt-5">
            <StepHeading n={3} title="Who is calling" hint="How the assistant introduces itself on the phone." />
            <label className={labelCls}>
              Hiring company <span className="text-red-600">*</span>
            </label>
            <input
              value={draft.hiring_company ?? ""}
              onChange={(e) => setDraft((d) => ({ ...d, hiring_company: e.target.value }))}
              placeholder="e.g. Acme Corp"
              aria-invalid={!stepsDone.company}
              disabled={!canWrite || saveMutation.isPending}
              className={inputCls}
            />
            <p className="mt-1.5 rounded-lg bg-[#F5F3EE] px-3 py-2 text-xs leading-relaxed text-[#404040]">
              <span className="text-[#737373]">The candidate hears:</span>{" "}
              &ldquo;Hi, this is Maya, an AI assistant calling from{" "}
              <span className="font-medium text-[#0F0F0F]">
                {(draft.hiring_company || "…").trim() || "…"}
              </span>
              &rsquo;s hiring team.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* ── 3. Questions ─────────────────────────────────────────────────── */}
      <Step
        n={4}
        title="Questions (required)"
        hint="The assistant asks these in order, word for word, and probes once when an answer is thin. Drag the handle to reorder or click a question to reword it."
        aside={
          <span className="text-xs text-[#737373]">
            {coveredCount}/{competencies.length} competencies
          </span>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {/* Generation is offered only until the round is finalised. Once a
              plan has been saved, regenerating would silently discard wording
              the recruiter curated (and that candidates may already have been
              asked), so from then on the list is edited, not rebuilt. */}
          {canWrite && !(isEditing && draft.question_plan.length > 0) && (
            <button
              onClick={() => generateMutation.mutate(draft.interview_depth ?? "screening")}
              disabled={generateMutation.isPending || saveMutation.isPending}
              className="h-9 px-4 border border-[#0F0F0F] bg-[#0F0F0F] text-white text-xs font-medium rounded-xl hover:bg-[#262626] transition-colors disabled:opacity-60"
            >
              {generateMutation.isPending
                ? "Generating…"
                : draft.question_plan.length
                  ? "Regenerate from JD + rubric"
                  : "Generate from JD + rubric"}
            </button>
          )}
          {!isEditing && draft.question_plan.length > 0 && (
            <span className="text-xs text-[#737373]">
              Regenerating replaces the list below.
            </span>
          )}
          {isEditing && draft.question_plan.length > 0 && (
            <span className="text-xs text-[#737373]">
              Edit the wording below. This plan is live, so it is no longer
              regenerated from scratch.
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          <DndContext
            sensors={questionSensors}
            collisionDetection={closestCenter}
            onDragEnd={handleQuestionDragEnd}
          >
            <SortableContext items={questionIds} strategy={verticalListSortingStrategy}>
              <div className="space-y-2.5">
                {draft.question_plan.map((q, idx) => (
                  <SortableQuestionCard
                    key={questionIds[idx]}
                    id={questionIds[idx]}
                    disabled={!canWrite || saveMutation.isPending}
                    position={idx + 1}
                  >
                    <div className="group rounded-xl border border-[#E8E5DF] bg-white transition-colors focus-within:border-[#C85A17]/50">
              <div className="flex items-start gap-3 px-3.5 pt-3">
                <span className="mt-0.5 shrink-0 text-xs font-bold tabular-nums text-[#C85A17]">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                {/* Styled as an input rather than bare text: a borderless
                    textarea on a card reads as a label, and recruiters did not
                    realise the wording was theirs to change. The border stays
                    faint until hover/focus so a list of ten questions does not
                    become a wall of boxes. */}
                <textarea
                  value={q.text}
                  onChange={(e) => updateQuestion(idx, { text: e.target.value })}
                  rows={2}
                  placeholder="Question the agent will ask, word for word"
                  aria-label={`Question ${idx + 1} text`}
                  aria-invalid={fieldInvalid("question_plan", idx, "text")}
                  disabled={!canWrite || saveMutation.isPending}
                  className="min-h-0 flex-1 resize-none rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm leading-relaxed text-[#0F0F0F] transition-colors placeholder:text-[#A3A3A3] hover:border-[#E8E5DF] hover:bg-[#FAFAF8] focus:border-[#0F0F0F] focus:bg-white focus:outline-none [field-sizing:content]"
                />
                {/* The wording actually spoken on a Hindi call. Shown beside
                    the English so the recruiter can see what was translated
                    and fix it: this is the text the agent reads out, and a
                    mistranslation is otherwise invisible until someone reads a
                    transcript. Empty until the config is saved once. */}
                {(draft.language ?? "en") === "hi" && (
                  <textarea
                    value={q.text_hi ?? ""}
                    onChange={(e) => updateQuestion(idx, { text_hi: e.target.value })}
                    rows={2}
                    placeholder="Hindi wording — filled in when you save"
                    aria-label={`Question ${idx + 1} in Hindi`}
                    lang="hi"
                    disabled={!canWrite || saveMutation.isPending}
                    className="min-h-0 flex-1 resize-none rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm leading-relaxed text-[#404040] transition-colors placeholder:text-[#A3A3A3] hover:border-[#E8E5DF] hover:bg-[#FAFAF8] focus:border-[#0F0F0F] focus:bg-white focus:outline-none [field-sizing:content]"
                  />
                )}
                {canWrite && <span
                  aria-hidden="true"
                  title="Editable"
                  className="mt-1 shrink-0 text-[#D4D4D4] opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-0"
                >
                  <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9.5 2.5l2 2L5 11l-2.5.5L3 9l6.5-6.5z" />
                  </svg>
                </span>}
                {canWrite && <button
                  onClick={() => removeQuestion(idx)}
                  aria-label="Remove question"
                  title="Remove question"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#D4D4D4] transition-colors hover:bg-red-50 hover:text-red-600 group-hover:text-[#737373]"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M2 2l8 8M10 2l-8 8" />
                  </svg>
                </button>}
              </div>
              <div className="mt-2 flex flex-col gap-2 border-t border-[#F0EEE8] px-3.5 py-2 sm:flex-row sm:items-center">
                <select
                  value={q.competency_ref}
                  onChange={(e) => updateQuestion(idx, { competency_ref: e.target.value })}
                  title="Competency this question assesses"
                  aria-invalid={fieldInvalid("question_plan", idx, "competency_ref")}
                  disabled={!canWrite || saveMutation.isPending}
                  className="h-7 w-fit max-w-full shrink-0 cursor-pointer rounded-md bg-[#F5F3EE] px-2 pr-6 text-xs font-medium text-[#404040] focus:outline-none"
                >
                  <option value="" disabled>Select a competency</option>
                  {!competencies.includes(q.competency_ref) && q.competency_ref && (
                    <option value={q.competency_ref}>{q.competency_ref} (not in rubric)</option>
                  )}
                  {competencies.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#A3A3A3]">
                    Listen for
                  </span>
                  <ListenForInput
                    value={q.expected_signals}
                    onChange={(expected_signals) => updateQuestion(idx, { expected_signals })}
                    disabled={!canWrite || saveMutation.isPending}
                  />
                </div>
              </div>
                    </div>
                  </SortableQuestionCard>
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {draft.question_plan.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#E8E5DF] py-6 text-center text-sm text-[#737373]">
              No questions yet. Generate a plan from the job description, or add one manually.
            </p>
          )}
          {canWrite && (
            <button
              type="button"
              onClick={addQuestion}
              disabled={saveMutation.isPending}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-dashed border-[#D4D4D4] bg-white text-xs font-medium text-[#404040] transition-colors hover:border-[#0F0F0F]/40 hover:bg-[#FAFAF8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              + Add question
            </button>
          )}
        </div>
      </Step>

      {/* ── 4. Qualification checks ─────────────────────────────────────────
          Each toggle reveals only its own fields, so an unused check costs no
          screen space. */}
      <Step
        n={5}
        title="Qualification checks"
        hint="Logistics the call captures. Budget and band are never spoken to the candidate."
      >
        <div className="space-y-3">
          {([
            ["ask_compensation", "Compensation", "current and expected, asked last"],
            ["ask_notice", "Notice period", "captured, never evaluated aloud"],
            ["ask_location", "Location and work model", "drives the relocation check"],
          ] as const).map(([key, label, hint]) => {
            const on = draft.qualification?.[key] ?? true;
            return (
              <div key={key} className="rounded-xl border border-[#E8E5DF] bg-white">
                <label className="flex cursor-pointer select-none items-center gap-3 px-3.5 py-3">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => setQual({ [key]: e.target.checked })}
                    disabled={!canWrite || saveMutation.isPending}
                    className="h-4 w-4 accent-[#0F0F0F]"
                  />
                  <span className="text-sm text-[#0F0F0F]">
                    {label}
                    <span className="ml-2 text-xs text-[#737373]">{hint}</span>
                  </span>
                </label>

                {on && key === "ask_compensation" && (
                  <div className="grid grid-cols-1 gap-4 border-t border-[#F0EEE8] px-3.5 py-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>
                        Budget cap, annual{" "}
                        <span className="text-[#737373]">(never shown to candidate)</span>
                      </label>
                      <input
                        type="number" min={0}
                        value={draft.qualification?.budget_cap ?? ""}
                        onChange={(e) => setQual({ budget_cap: e.target.value ? Number(e.target.value) : null })}
                        disabled={!canWrite || saveMutation.isPending}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Negotiation band %</label>
                      <input
                        type="number" min={0} max={100}
                        value={Number.isFinite(draft.qualification?.budget_band_pct ?? 10) ? (draft.qualification?.budget_band_pct ?? 10) : ""}
                        onChange={(e) => setQual({ budget_band_pct: e.target.valueAsNumber })}
                        disabled={!canWrite || saveMutation.isPending}
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}

                {on && key === "ask_location" && (
                  <div className="grid grid-cols-1 gap-4 border-t border-[#F0EEE8] px-3.5 py-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Work model</label>
                      <select
                        value={draft.qualification?.work_model ?? ""}
                        onChange={(e) => setQual({ work_model: (e.target.value || null) as "remote" | "onsite" | "hybrid" | null })}
                        disabled={!canWrite || saveMutation.isPending}
                        className={inputCls}
                      >
                        <option value="">Not set</option>
                        <option value="remote">Remote</option>
                        <option value="onsite">Onsite</option>
                        <option value="hybrid">Hybrid</option>
                      </select>
                    </div>
                    {(draft.qualification?.work_model === "onsite" || draft.qualification?.work_model === "hybrid") && (
                      <>
                        <div>
                          <label className={labelCls}>
                            Job city <span className="text-red-600">*</span>
                          </label>
                          <input
                            value={draft.qualification?.job_city ?? ""}
                            onChange={(e) => setQual({ job_city: e.target.value || null })}
                            placeholder="e.g. Bangalore"
                            aria-invalid={needsJobCity}
                            disabled={!canWrite || saveMutation.isPending}
                            className={
                              needsJobCity
                                ? inputCls.replace("border-[#D4D4D4]", "border-red-400") + " bg-red-50/40"
                                : inputCls
                            }
                          />
                          {needsJobCity && (
                            <p className="mt-1 text-xs text-red-600">
                              {draft.qualification?.relocation_required
                                ? "Required: the relocation check needs a city the agent can name."
                                : "Required for an " + (draft.qualification?.work_model ?? "onsite") + " role: the agent asks whether being based here works."}
                            </p>
                          )}
                        </div>
                        <label className="flex items-center gap-3 cursor-pointer select-none sm:col-span-2">
                          <input
                            type="checkbox"
                            checked={draft.qualification?.relocation_required ?? false}
                            onChange={(e) => setQual({ relocation_required: e.target.checked })}
                            disabled={!canWrite || saveMutation.isPending}
                            className="h-4 w-4 accent-[#0F0F0F]"
                          />
                          <span className="text-sm text-[#0F0F0F]">Relocation required
                            <span className="text-xs text-[#737373] ml-2">if the candidate is far and will not relocate, the call ends</span></span>
                        </label>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <label className={labelCls}>Facts the assistant may share</label>
          <p className="mb-2 text-xs text-[#737373]">
            Answers to candidate questions. Anything not listed here gets an honest
            &ldquo;the recruiter will follow up&rdquo;.
          </p>
          <div className="space-y-2">
            {(draft.qualification?.role_facts ?? []).map((fact, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={fact}
                  onChange={(e) => setQual({ role_facts: (draft.qualification?.role_facts ?? []).map((f, j) => (j === i ? e.target.value : f)) })}
                  disabled={!canWrite || saveMutation.isPending}
                  className={inputCls}
                  placeholder="e.g. Hybrid, 3 days in office"
                />
                {canWrite && <button
                  type="button"
                  onClick={() => setQual({ role_facts: (draft.qualification?.role_facts ?? []).filter((_, j) => j !== i) })}
                  className="text-xs text-[#737373] px-2 hover:text-red-600"
                >Remove</button>}
              </div>
            ))}
            {canWrite && <button
              type="button"
              onClick={() => setQual({ role_facts: [...(draft.qualification?.role_facts ?? []), ""] })}
              className="text-xs text-[#0F0F0F] font-medium"
            >+ Add fact</button>}
          </div>
        </div>
      </Step>

      {/* ── 5. Call settings — collapsed: sensible defaults, rarely changed ── */}
      <details className="mb-6 rounded-2xl border border-[#E8E5DF] bg-[#FAFAF8]">
        <summary className="cursor-pointer list-none px-4 py-3.5 text-sm font-semibold text-[#0F0F0F] marker:content-none">
          <span className="flex items-center justify-between">
            Call settings
            <span className="text-xs font-normal text-[#737373]">
              {draft.default_country_code} · {draft.calling_window.start}–{draft.calling_window.end}
            </span>
          </span>
        </summary>
        <div className="grid grid-cols-1 gap-4 border-t border-[#E8E5DF] px-4 py-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="default-country-code">Default country code</label>
            <div
              className={!canWrite ? "pointer-events-none opacity-50" : ""}
              aria-disabled={!canWrite || saveMutation.isPending}
            >
              <CountryCodeSelect
                id="default-country-code"
                value={draft.default_country_code}
                onChange={(next) => setDraft((d) => ({ ...d, default_country_code: next }))}
              />
            </div>
            <p className="mt-1 text-xs text-[#737373]">
              Used when a candidate&rsquo;s number has no country code. Search by name
              or by code.
            </p>
          </div>
          <div>
            <label className={labelCls}>Calling window start</label>
            <input
              type="time"
              value={draft.calling_window.start}
              onChange={(e) => setDraft((d) => ({ ...d, calling_window: { ...d.calling_window, start: e.target.value } }))}
              disabled={!canWrite || saveMutation.isPending}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Calling window end</label>
            <input
              type="time"
              value={draft.calling_window.end}
              onChange={(e) => setDraft((d) => ({ ...d, calling_window: { ...d.calling_window, end: e.target.value } }))}
              disabled={!canWrite || saveMutation.isPending}
              className={inputCls}
            />
          </div>
        </div>
      </details>

      {/* ── Sticky actions: blockers sit WITH the button that they block, so a
             failed save explains itself without scrolling. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[#E8E5DF] bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3 sm:px-6 lg:px-8">
          {saveBlockers.length > 0 && (
            <div role="alert" className="max-h-40 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2">
              {saveBlockers.map((msg, i) => (
                <p key={i} className="text-xs leading-relaxed text-red-800">{msg}</p>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-xs text-[#737373] sm:block">
              {stepsDone.company && stepsDone.questions
                ? `${draft.question_plan.length} question${draft.question_plan.length === 1 ? "" : "s"} · ${
                    DEPTH_LABEL[draft.interview_depth ?? "screening"]
                  }`
                : "Add a hiring company and at least one question to start calling."}
            </p>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link
                to="/screenings/$id"
                params={{ id }}
                search={{ tab: "Screening" }}
                className="h-9 px-4 flex items-center text-sm font-medium text-[#404040] hover:text-[#0F0F0F]"
              >
                Cancel
              </Link>
              {canWrite && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saveMutation.isPending || generateMutation.isPending}
                  title={saveBlockers.length > 0 ? saveBlockers.join(" ") : undefined}
                  className="h-9 px-5 border border-[#0F0F0F] bg-[#0F0F0F] text-white text-sm font-medium rounded-xl hover:bg-[#262626] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saveMutation.isPending ? "Saving…" : isEditing ? "Save changes" : "Save voice round"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * One numbered configuration step.
 *
 * Numbering plus card grouping gives the page a reading order, and each step
 * states what it changes about the call.
 */
interface Choice<T extends string> {
  value: T;
  label: string;
  lead: string;
  body: string;
}

/** Dropdown picker that keeps the selected choice's guidance visible. */
function ChoiceSelect<T extends string>({
  choices,
  value,
  disabled,
  onChange,
  ariaLabel,
  unavailableLabel,
}: {
  choices: Choice<T>[];
  value: T;
  disabled: boolean;
  onChange: (value: T) => void;
  ariaLabel: string;
  unavailableLabel?: string;
}) {
  const selected = choices.find((choice) => choice.value === value);

  return (
    <div>
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const choice = choices.find((option) => option.value === event.target.value);
          if (choice) onChange(choice.value);
        }}
        className={`${inputCls} bg-white`}
      >
        {!selected && unavailableLabel && (
          <option value={value} disabled>{unavailableLabel}</option>
        )}
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>{choice.label}</option>
        ))}
      </select>
      {selected && (
        <p className="mt-1.5 text-xs leading-relaxed text-[#737373]">
          <span className="font-medium text-[#404040]">{selected.lead}.</span> {selected.body}
        </p>
      )}
    </div>
  );
}

function SortableQuestionCard({
  id,
  disabled,
  position,
  children,
}: {
  id: string;
  disabled: boolean;
  position: number;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-start gap-1.5 ${isDragging ? "relative opacity-90" : ""}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={`Drag question ${position} to reorder`}
        title="Drag to reorder"
        className="mt-3 flex h-8 w-6 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-[#A3A3A3] transition-colors hover:bg-white hover:text-[#404040] active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
      >
        <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="3" r="1" /><circle cx="7" cy="3" r="1" />
          <circle cx="3" cy="7" r="1" /><circle cx="7" cy="7" r="1" />
          <circle cx="3" cy="11" r="1" /><circle cx="7" cy="11" r="1" />
        </svg>
      </button>
      <div className={`min-w-0 flex-1 ${isDragging ? "rounded-xl shadow-lg ring-1 ring-[#E8E5DF]" : ""}`}>
        {children}
      </div>
    </div>
  );
}

function ListenForInput({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
}) {
  const serializedValue = value.join(", ");
  const [draftValue, setDraftValue] = useState(serializedValue);

  useEffect(() => {
    setDraftValue(serializedValue);
  }, [serializedValue]);

  function commit() {
    const nextValue = draftValue
      .split(",")
      .map((signal) => signal.trim())
      .filter(Boolean);
    setDraftValue(nextValue.join(", "));
    onChange(nextValue);
  }

  return (
    <input
      value={draftValue}
      onChange={(event) => setDraftValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      placeholder="comma-separated, guides the follow-up"
      title="Private notes on what a strong answer mentions — the agent probes once when these are missing, and never reads them aloud"
      disabled={disabled}
      className="h-7 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-xs text-[#404040] transition-colors placeholder:text-[#C9C5BD] hover:border-[#E8E5DF] hover:bg-[#FAFAF8] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
    />
  );
}

function Step({
  n,
  title,
  hint,
  aside,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-4 rounded-2xl border border-[#E8E5DF] bg-[#FAFAF8] p-4 sm:mb-6 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <StepHeading n={n} title={title} hint={hint} className="mb-0" />
        {aside}
      </div>
      {children}
    </section>
  );
}

function StepHeading({
  n,
  title,
  hint,
  className = "mb-3",
}: {
  n: number;
  title: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`${className} flex items-start gap-2.5`}>
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F0F0F] text-[10px] font-bold text-white">
        {n}
      </span>
      <div>
        <h2 className="text-sm font-semibold text-[#0F0F0F]">{title}</h2>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-[#737373]">{hint}</p>}
      </div>
    </div>
  );
}
