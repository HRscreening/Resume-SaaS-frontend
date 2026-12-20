import { useEffect, useState } from "react";
import { ChevronDown, Loader2, Search } from "lucide-react";
import type { MatchTierId, StagesMap, RubricCategory } from "@/types";
import type { CandidateQuery } from "@/modules/screening/hooks/screening/custom/useCandidateQuery";
import ExperienceRangeSelector from "@/modules/screening/components/shared/filters/ExperienceRangeSelector";
import { MultiSelectPopover } from "@/modules/screening/components/shared/filters/MultiSelectPopover";
import { FilterDialog } from "@/modules/screening/components/Screening/filters/FilterDialog";
import { TIER_OPTIONS } from "./matchTiers";
import { sortedStages } from "@/lib/stages";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import { TimeRangeFilter } from '@/modules/screening/components/shared/filters/TimeRangeFilter';
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface ScreeningToolbarProps {
  screeningId: string;
  candidateQuery: CandidateQuery;
  stages: StagesMap;
  categories: RubricCategory[];
}

const matchOptions = TIER_OPTIONS.map((tier) => ({ value: tier.id, label: tier.label, dot: tier.dot }));

function chipValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  try { return JSON.stringify(value); } catch { return String(value); }
}

export function ScreeningToolbar({ screeningId, candidateQuery, stages, categories }: ScreeningToolbarProps) {
  const state = candidateQuery.state;
  const [draftQuery, setDraftQuery] = useState(state.screenQuery ?? "");
  const analytics = useAnalytics();
  const [scope, setScope] = useState<NonNullable<typeof state.screenScope> | "">(state.screenScope ?? "");
  useEffect(() => setScope(state.screenScope ?? ""), [state.screenScope]);

  useEffect(() => setDraftQuery(state.screenQuery ?? ""), [state.screenQuery]);

  const stageOptions = sortedStages(stages).map((stage) => ({
    value: stage.name,
    label: stage.name,
    dot: stage.color,
  }));
  const hasStage = (state.screenStage?.length ?? 0) > 0;
  const hasMatch = (state.screenMatch?.length ?? 0) > 0;
  const hasScore = state.screenOverallScore !== undefined;
  const hasExperience = (state.sExp?.min ?? 0) > 0 || (state.sExp?.max ?? 50) < 50;
  const hasActiveMustHaveFilter = state.screenMustHavePassed !== undefined;
  const hasActiveFilters = Boolean(state.screenSort.length || state.sName || state.sCurrentRole || state.sCurrentCompany || state.screenQuery || state.screenActivityTime || Object.keys(state.screenCategoryScores ?? {}).length) || hasStage || hasMatch || hasScore || hasExperience || hasActiveMustHaveFilter;

  useEffect(() => {
    const filterCount = (state.screenQuery ? 1 : 0) + Number(hasStage) + Number(hasMatch) + Number(hasScore) + Number(hasExperience) + Number(hasActiveMustHaveFilter);
    if (filterCount > 0) analytics.track(AnalyticsEvent.FILTERS_APPLIED, { screeningId, filterCount });
  }, [analytics, hasActiveMustHaveFilter, hasExperience, hasMatch, hasScore, hasStage, screeningId, state.screenQuery]);

  const interpretation = candidateQuery.query.data?.pages[0]?.interpretation;
  const interpretationFilters = interpretation
    ? [...Object.entries(interpretation.inferred_filters), ...Object.entries(interpretation.applied_filters)]
        .filter(([key]) => key.toLowerCase() !== "type")
    : [];
  const submittedQuery = state.screenQuery ?? "";
  const searchIsLoading = Boolean(submittedQuery) &&
    candidateQuery.query.isFetching &&
    draftQuery.trim() === submittedQuery;

  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
      <form
        className="flex w-full max-w-2xl items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          candidateQuery.setSearch(draftQuery, scope || undefined);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737373]" />
          <Input
            value={draftQuery}
            maxLength={500}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder="Search candidates with natural language..."
            aria-label="Search screened candidates"
            className="h-10 pl-9 pr-3"
          />
        </div>
        <select className="h-10 rounded-lg border px-2 text-sm" aria-label="Search scope" value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
          <option value="">Automatic</option>
          <option value="parsed">Resume</option>
          <option value="scored">Resume Evaluation</option>
          <option value="voice">Voice Screening</option>
          <option value="interview">AI Interview</option>
        </select>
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
        <select aria-label="Sort results" className="h-9 rounded-lg border px-2 text-sm" value={state.screenSort[0] ? state.screenSort[0].field + ":" + state.screenSort[0].direction : ""} onChange={event => {
          const [field, direction] = event.target.value.split(":");
          candidateQuery.setSort(field ? [{ field, direction: direction as "asc" | "desc" }] : []);
        }}>
          <option value="">Default order</option>
          <option value="overall_score:desc">Highest score</option><option value="overall_score:asc">Lowest score</option>
          <option value="candidate_name:asc">Name A–Z</option><option value="candidate_name:desc">Name Z–A</option>
          <option value="experience:desc">Most experience</option><option value="experience:asc">Least experience</option>
          <option value="stage:asc">Stage A–Z</option><option value="applied_at:desc">Newest applications</option>
        </select>
        <TimeRangeFilter value={state.screenActivityTime} onChange={candidateQuery.setActivityTime} activityTypes={['parsed', 'scored', 'voice', 'interview']} defaultActivityType="scored" />
        {([["sName", "Name"], ["sCurrentRole", "Current role"], ["sCurrentCompany", "Current company"]] as const).map(([key, label]) => (
          <input key={key + (state[key] ?? "")} aria-label={label} placeholder={label} defaultValue={state[key] ?? ""} className="h-9 w-32 rounded-lg border px-2 text-sm" onBlur={event => { if (event.target.value !== (state[key] ?? "")) candidateQuery.setFilter(key, event.target.value || undefined); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
        ))}
        <ExperienceRangeSelector setExperienceRange={candidateQuery.setExperience} initialRange={state.sExp} />
        <MultiSelectPopover label="Stage" options={stageOptions} value={state.screenStage} onChange={(value) => candidateQuery.setStage(value as string[])} emptyHint="No stages configured" />
        <MultiSelectPopover label="Match" options={matchOptions} value={state.screenMatch as MatchTierId[]} onChange={(value) => candidateQuery.setMatch(value as MatchTierId[])} />
        <FilterDialog categories={categories} onCategoryChange={candidateQuery.setCategoryRange} onOverallChange={candidateQuery.setOverallRange} state={state} />
        <DropdownMenu>
          <DropdownMenuTrigger
            className={`h-9 px-3 rounded-lg cursor-pointer text-sm font-medium flex items-center gap-2 whitespace-nowrap outline-none ${hasActiveMustHaveFilter
              ? "text-[#8A6D46] bg-[#FBF1E4] border border-[#F0D9B5]"
              : "text-[#404040]"}`}
          >
            Must Have{hasActiveMustHaveFilter ? (state.screenMustHavePassed ? ": Passed" : ": Failed") : ""}
            <ChevronDown size={14} className={hasActiveMustHaveFilter ? "text-[#8A6D46]" : "text-[#A3A3A3]"} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={6} className="w-44 p-1.5 rounded-lg border border-[#E5E5E5] bg-white shadow-lg">
            <DropdownMenuRadioGroup
              value={hasActiveMustHaveFilter ? String(state.screenMustHavePassed) : "all"}
              onValueChange={(value) => candidateQuery.setMustHavePassed(value === "all" ? undefined : value === "true")}
            >
              <DropdownMenuRadioItem value="all" className="cursor-pointer">All</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="true" className="cursor-pointer">Passed</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="false" className="cursor-pointer">Failed</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => { candidateQuery.clearAll(); setDraftQuery(""); }}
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
