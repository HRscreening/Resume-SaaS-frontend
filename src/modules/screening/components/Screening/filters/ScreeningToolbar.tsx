import { useEffect, useState } from "react";
import { ChevronDown, ClipboardCheck, FileText, ListChecks, Loader2, Mic, Plus, Video, X } from "lucide-react";
import type { StagesMap, RubricCategory } from "@/types";
import type { CandidateQuery } from "@/modules/screening/hooks/screening/custom/useCandidateQuery";
import type { SearchScope } from "@/modules/screening/types/searchSchema";
import ExperienceRangeSelector from "@/modules/screening/components/shared/filters/ExperienceRangeSelector";
import { MultiSelectPopover } from "@/modules/screening/components/shared/filters/MultiSelectPopover";
import { SortOrderFilter } from "@/modules/screening/components/shared/filters/SortOrderFilter";
import { FilterDialog } from "@/modules/screening/components/Screening/filters/FilterDialog";
import { sortedStages } from "@/lib/stages";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import { TimeRangeFilter } from '@/modules/screening/components/shared/filters/TimeRangeFilter';
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface ScreeningToolbarProps {
  screeningId: string;
  candidateQuery: CandidateQuery;
  stages: StagesMap;
  categories: RubricCategory[];
}

const SEARCH_SCOPES = [
  { value: "parsed", label: "Resume", chip: ":resume", description: "Skills, experience and qualifications", icon: FileText },
  { value: "scored", label: "Resume screening", chip: ":screening", description: "Resume scores and rubric evaluations", icon: ClipboardCheck },
  { value: "voice", label: "Voice", chip: ":voice", description: "Voice screening responses", icon: Mic },
  { value: "interview", label: "Interview", chip: ":interview", description: "AI interview responses and results", icon: Video },
] as const;


function chipValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  try { return JSON.stringify(value); } catch { return String(value); }
}

export function ScreeningToolbar({ screeningId, candidateQuery, stages, categories }: ScreeningToolbarProps) {
  const state = candidateQuery.state;
  const [draftQuery, setDraftQuery] = useState(state.screenQuery ?? "");
  const analytics = useAnalytics();
  const [scope, setScope] = useState<SearchScope | "">(state.screenScope ?? "");
  const selectedScope = SEARCH_SCOPES.find((option) => option.value === scope);
  useEffect(() => setScope(state.screenScope ?? ""), [state.screenScope]);

  useEffect(() => setDraftQuery(state.screenQuery ?? ""), [state.screenQuery]);

  const stageOptions = sortedStages(stages).map((stage) => ({
    value: stage.name,
    label: stage.name,
    dot: stage.color,
  }));
  const hasStage = (state.screenStage?.length ?? 0) > 0;
  const hasScore = state.screenOverallScore !== undefined || (state.screenCriterionFilters?.length ?? 0) > 0 || !!state.screenVoiceOverallScore || !!state.screenInterviewOverallScore || !!state.screenVoiceRecommendation || !!state.screenInterviewRecommendation;
  const hasExperience = (state.sExp?.min ?? 0) > 0 || (state.sExp?.max ?? 50) < 50;
  const hasActiveMustHaveFilter = typeof state.screenMustHavePassed === "boolean";
  const hasActiveFilters = Boolean(state.screenSort.length || state.sName || state.sCurrentRole || state.sCurrentCompany || state.screenQuery || state.screenActivityTime) || hasStage || hasScore || hasExperience || hasActiveMustHaveFilter;

  useEffect(() => {
    const filterCount = (state.screenQuery ? 1 : 0) + Number(hasStage) + Number(hasScore) + Number(hasExperience) + Number(hasActiveMustHaveFilter);
    if (filterCount > 0) analytics.track(AnalyticsEvent.FILTERS_APPLIED, { screeningId, filterCount });
  }, [analytics, hasActiveMustHaveFilter, hasExperience, hasScore, hasStage, screeningId, state.screenQuery]);

  const interpretation = candidateQuery.query.data?.pages[0]?.interpretation;
  const interpretationFilters = interpretation
    ? [...Object.entries(interpretation.inferred_filters), ...Object.entries(interpretation.applied_filters)]
        .filter(([key]) => key.toLowerCase() !== "type")
    : [];
  const submittedQuery = state.screenQuery ?? "";
  const searchIsLoading = Boolean(submittedQuery) &&
    candidateQuery.query.isFetching &&
    draftQuery.trim() === submittedQuery &&
    scope === (state.screenScope ?? "");

  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
      <form
        className="flex w-full max-w-2xl items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          candidateQuery.setSearch(draftQuery, scope || undefined);
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-input bg-white px-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Select search scope"
                title="Select search scope"
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#F5F5F5] hover:text-[#0F0F0F] outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-[#F5F5F5]"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={8} className="w-max max-w-[calc(100vw-2rem)] rounded-lg border border-[#E5E5E5] bg-white p-1.5 shadow-lg">
              <DropdownMenuLabel className="px-2 py-1 text-xs font-medium text-[#737373]">Search scope</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={scope} onValueChange={(value) => setScope(value as SearchScope)}>
                {SEARCH_SCOPES.map(({ value, label, description, icon: Icon }) => (
                  <DropdownMenuRadioItem
                    key={value}
                    value={value}
                    className="min-h-9 cursor-pointer gap-2.5 px-2 py-2 pr-8 data-[state=checked]:bg-[#FBF1E4] data-[state=checked]:text-[#8A6D46]"
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="shrink-0 font-medium">{label}</span>
                    <span className="text-xs text-[#737373]">{description}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {selectedScope && (
            <button
              type="button"
              aria-label={`Remove ${selectedScope.label} search scope`}
              title="Remove scope and search automatically"
              onClick={() => setScope("")}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#F0D9B5] bg-[#FBF1E4] px-1.5 text-xs font-medium text-[#8A6D46] hover:bg-[#F5E5CF] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <selectedScope.icon className="size-3.5" aria-hidden="true" />
              {selectedScope.chip}
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
          <Input
            value={draftQuery}
            maxLength={500}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder="Search candidates with natural language..."
            aria-label="Search screened candidates"
            className="h-10 flex-1 border-0 px-1 shadow-none focus-visible:ring-0"
          />
        </div>
        <button
          type="submit"
          disabled={searchIsLoading}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F0F0F] px-4 text-sm font-medium text-white hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {searchIsLoading && <Loader2 size={14} className="animate-spin" />}
          Search
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        <SortOrderFilter
          label="Sort results"
          value={state.screenSort[0] ? `${state.screenSort[0].field}:${state.screenSort[0].direction}` : ""}
          onChange={(value) => {
            const [field, direction] = value.split(":");
            candidateQuery.setSort(field ? [{ field, direction: direction as "asc" | "desc" }] : []);
          }}
          options={[
            { value: "overall_score:desc", label: "Highest score" },
            { value: "overall_score:asc", label: "Lowest score" },
            { value: "candidate_name:asc", label: "Name A–Z" },
            { value: "candidate_name:desc", label: "Name Z–A" },
            { value: "experience:desc", label: "Most experience" },
            { value: "experience:asc", label: "Least experience" },
            { value: "stage:asc", label: "Stage A–Z" },
            { value: "applied_at:desc", label: "Newest applications" },
          ]}
        />
        <TimeRangeFilter value={state.screenActivityTime} onChange={candidateQuery.setActivityTime} activityTypes={['parsed', 'scored', 'voice', 'interview']} defaultActivityType="scored" />
        {([["sName", "Name"], ["sCurrentRole", "Current role"], ["sCurrentCompany", "Current company"]] as const).map(([key, label]) => (
          <input key={key + (state[key] ?? "")} aria-label={label} placeholder={label} defaultValue={state[key] ?? ""} className="h-9 w-32 rounded-lg border px-2 text-sm" onBlur={event => { if (event.target.value !== (state[key] ?? "")) candidateQuery.setFilter(key, event.target.value || undefined); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
        ))}
        <ExperienceRangeSelector setExperienceRange={candidateQuery.setExperience} initialRange={state.sExp} />
        <MultiSelectPopover label="Stage" options={stageOptions} value={state.screenStage} onChange={(value) => candidateQuery.setStage(value as string[])} emptyHint="No stages configured" />
        <FilterDialog categories={categories} onChange={candidateQuery.setScoreFilters} state={state} />
        {(["Voice", "Interview"] as const).map(round => {
          const range = round === "Voice" ? state.screenVoiceOverallScore : state.screenInterviewOverallScore;
          const recommendation = round === "Voice" ? state.screenVoiceRecommendation : state.screenInterviewRecommendation;
          return <div key={round} className="flex items-center gap-1 rounded-lg border px-2" aria-label={`${round} filters`}>
            <span className="text-xs font-medium">{round}</span>
            <input key={`${round}-min-${range?.min ?? ""}`} type="number" min={0} max={100} step="any" aria-label={`${round} minimum score`} placeholder="Min score" defaultValue={range?.min ?? ""} className="h-8 w-20 text-xs outline-none" onBlur={event => {
              const value = event.target.value === "" ? undefined : Number(event.target.value);
              if (value !== undefined && (value < 0 || value > 100)) return;
              if (value !== range?.min) candidateQuery.setRoundScore(round, value === undefined && range?.max === undefined ? undefined : { ...range, min: value });
            }} />
            <input key={`${round}-max-${range?.max ?? ""}`} type="number" min={0} max={100} step="any" aria-label={`${round} maximum score`} placeholder="Max score" defaultValue={range?.max ?? ""} className="h-8 w-20 text-xs outline-none" onBlur={event => {
              const value = event.target.value === "" ? undefined : Number(event.target.value);
              if (value !== undefined && (value < 0 || value > 100)) return;
              if (value !== range?.max) candidateQuery.setRoundScore(round, value === undefined && range?.min === undefined ? undefined : { ...range, max: value });
            }} />
            <select aria-label={`${round} recommendation`} value={recommendation ?? ""} onChange={event => candidateQuery.setRoundRecommendation(round, event.target.value ? event.target.value as "advance" | "hold" | "reject" : undefined)} className="h-8 bg-white text-xs">
              <option value="">Any recommendation</option>
              <option value="advance">Advance</option>
              <option value="hold">Hold</option>
              <option value="reject">Reject</option>
            </select>
          </div>;
        })}
        <DropdownMenu>
          <DropdownMenuTrigger
            className={`group flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none ${hasActiveMustHaveFilter
              ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]"
              : "text-[#404040] hover:bg-[#F5F5F5]"}`}
          >
            <ListChecks size={14} className={hasActiveMustHaveFilter ? "text-[#C17A3D]" : "text-[#737373]"} aria-hidden="true" />
            <span>Must Have{hasActiveMustHaveFilter ? (state.screenMustHavePassed ? ": Passed" : ": Failed") : ""}</span>
            <ChevronDown size={14} className="text-[#A3A3A3] transition-transform group-data-[state=open]:rotate-180" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={6} className="w-32 rounded-lg border border-[#E5E5E5] bg-white p-1 shadow-md">
            <DropdownMenuRadioGroup
              value={hasActiveMustHaveFilter ? String(state.screenMustHavePassed) : "all"}
              onValueChange={(value) => candidateQuery.setMustHavePassed(value === "all" ? undefined : value === "true")}
            >
              {([
                { value: "all", label: "All" },
                { value: "true", label: "Passed" },
                { value: "false", label: "Failed" },
              ]).map(({ value, label }) => (
                <DropdownMenuRadioItem key={value} value={value} className="min-h-7 cursor-pointer rounded px-2 py-1 pr-6 text-[11px] text-[#404040] [&_svg]:size-3">
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => { candidateQuery.clearAll(); setDraftQuery(""); setScope(""); }}
            className="ml-1 cursor-pointer text-xs font-medium text-[#737373] underline underline-offset-2 hover:text-[#0F0F0F]"
          >
            Clear All
          </button>
        )}
      </div>

      {interpretation && (interpretation.lexical_queries.length > 0 || interpretationFilters.length > 0 || interpretation.fallback_used) && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Search interpretation">
          {interpretation.fallback_used && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">Fallback search</span>}
          {interpretation.lexical_queries.map((query) => <span key={`lexical-${query}`} className="rounded-full bg-[#F5F3EE] px-2.5 py-1 text-xs text-[#404040]">Term: {query}</span>)}
          {interpretationFilters.map(([key, value], index) => <span key={`${key}-${index}`} className="rounded-full bg-[#FBF1E4] px-2.5 py-1 text-xs text-[#6B4E2E]">{key}: {chipValue(value)}</span>)}
        </div>
      )}
    </div>
  );
}
