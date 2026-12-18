import { useEffect, useState } from "react";
import type { MatchTierId, StagesMap, RubricCategory } from "@/types"
import { FilterAddOnButton as AddNewFilterDropDown } from "@/modules/screening/components/Screening/filters/ScreeningFilterAddOnButton";
import { Screening_FILTER_KEYS, type ScreeningFilterKey } from "@/modules/screening/types/searchSchema"
import type { CandidateQuery } from "@/modules/screening/hooks/screening/custom/useCandidateQuery";
import { getFilterLabel } from "@/modules/screening/components/Screening/filters/ScreeningFilterUtils";
import { FilterButton } from "@/modules/screening/components/shared/filters/FilterButton";
import ExperienceRangeSelector from "@/modules/screening/components/shared/filters/ExperienceRangeSelector";
import { DEFAULT_RANGE } from "@/modules/screening/types/searchSchema";
import { MultiSelectPopover } from "@/modules/screening/components/shared/filters/MultiSelectPopover";
import { TIER_OPTIONS } from "./matchTiers";
import { sortedStages } from "@/lib/stages";

import { FilterDialog } from "@/modules/screening/components/Screening/filters/FilterDialog";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import { TimeRangeFilter } from "@/modules/screening/components/shared/filters/TimeRangeFilter";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ScreeningToolbarProps {
  screeningId: string;
  candidateQuery: CandidateQuery;
  stages: StagesMap;
  categories: RubricCategory[]

}




const matchOptions = TIER_OPTIONS.map((t) => ({
  value: t.id,
  label: t.label,
  dot: t.dot,
}));

export function ScreeningToolbar({
  screeningId,
  candidateQuery,
  stages,
  categories
}: ScreeningToolbarProps) {

  const state = candidateQuery.state;
  const [newFilter, setNewFilter] = useState<ScreeningFilterKey | null>(null);
  const analytics = useAnalytics();


  const stageOptions = sortedStages(stages).map((s) => ({
    value: s.name,
    label: s.name,
    dot: s.color,
  }));


  const activeFilters = Screening_FILTER_KEYS.filter(
    (key) => state[key] !== undefined && state[key] !== ""
  );

  const hasActiveStageFilter =
    (state.screenStage?.length ?? 0) > 0;

  const hasActiveMatchFilter =
    (state.screenMatch?.length ?? 0) > 0;

  const hasActiveScoreFilter =
    state.screenOverallScore !== undefined ||
    Object.keys(state.screenCategoryScores ?? {}).length > 0;

  const hasActiveActivityFilter = Boolean(state.screenActivityTime);
  const hasActiveMustHaveFilter = state.screenMustHavePassed !== undefined;

  const hasActiveFilters =
    activeFilters.length > 0 ||
    hasActiveStageFilter ||
    hasActiveMatchFilter ||
    hasActiveScoreFilter ||
    hasActiveActivityFilter ||
    hasActiveMustHaveFilter;


  const filtersToRender = newFilter && !activeFilters.includes(newFilter)
    ? [...activeFilters, newFilter]
    : activeFilters;

  useEffect(() => {
    const filterCount =
      activeFilters.length +
      (hasActiveStageFilter ? 1 : 0) +
      (hasActiveMatchFilter ? 1 : 0) +
      (hasActiveScoreFilter ? 1 : 0) +
      (hasActiveActivityFilter ? 1 : 0) +
      (hasActiveMustHaveFilter ? 1 : 0);
    if (filterCount > 0) {
      analytics.track(AnalyticsEvent.FILTERS_APPLIED, {
        screeningId,
        filterCount,
      });
    }
  }, [activeFilters.length, analytics, hasActiveActivityFilter, hasActiveMatchFilter, hasActiveScoreFilter, hasActiveStageFilter, hasActiveMustHaveFilter, screeningId]);



  return (
    <>
      <div className="flex flex-col items-start gap-2">



        <div className="flex flex-wrap items-center gap-1.5">

          <AddNewFilterDropDown handleFilterSelect={setNewFilter} AlreadyAppliedFilters={filtersToRender} />
          <TimeRangeFilter
            value={state.screenActivityTime}
            onChange={candidateQuery.setActivityTime}
            activityTypes={["scored", "voice", "interview"]}
            defaultActivityType="scored"
          />
          <ExperienceRangeSelector setExperienceRange={candidateQuery.setExperience} initialRange={candidateQuery.state.sExp} />

          <MultiSelectPopover
            label="Stage"
            options={stageOptions}
            value={state.screenStage}
            onChange={(v) => candidateQuery.setStage(v as string[])}
            emptyHint="No stages configured"
          />

          <MultiSelectPopover
            label="Match"
            options={matchOptions}
            value={state.screenMatch as MatchTierId[]}
            onChange={(v) => candidateQuery.setMatch(v as MatchTierId[])}
          />

          <FilterDialog
            categories={categories}
            onCategoryChange={candidateQuery.setCategoryRange}
            onOverallChange={candidateQuery.setOverallRange}
            state={candidateQuery.state}
          />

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




          {(hasActiveFilters) && (
            <button
              type="button"
              onClick={() => {
                candidateQuery.clearAll();
                setNewFilter(null);
              }}
              className="cursor-pointer text-xs font-medium text-[#737373] hover:text-[#0F0F0F] underline underline-offset-2 ml-1"

            >
              Clear All
            </button>
          )}

        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">


          {filtersToRender.map((key) => (
            <FilterButton
              key={key}
              label={getFilterLabel(key)}
              value={(state[key] ?? "") as string}
              onChange={(value) =>
                candidateQuery.setFilter(key, value)
              }
              initiallyOpen={key === newFilter}
              onRemove={() => {
                candidateQuery.setFilter(key, undefined);

                if (key === newFilter) {
                  setNewFilter(null);
                }
              }}
            />
          ))}

        </div>



      </div>


    </>
  );
}
