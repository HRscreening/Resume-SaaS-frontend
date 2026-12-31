import { useEffect, useState } from "react";
import { FilterAddOnButton as AddNewFilterDropDown } from "@/modules/screening/components/Application/filters/FilterAddOnButton";
import { APPLICATION_FILTER_KEYS, type ApplicationFilterKey } from "@/modules/screening/types/searchSchema"
import type { ApplicationQuery } from "@/modules/screening/hooks/application/custom/useApplicationQuery";
import { getFilterLabel } from "@/modules/screening/components/Application/filters/FilterUtils";
import { FilterButton } from "@/modules/screening/components/shared/filters/FilterButton";
import { DEFAULT_RANGE } from "@/modules/screening/types/searchSchema";
import ExperienceRangeSelector from "@/modules/screening/components/shared/filters/ExperienceRangeSelector";
import { MultiSelectPopover } from '@/modules/screening/components/shared/filters/MultiSelectPopover';
import { sortedStages } from '@/lib/stages';
import type { StagesMap } from '@/types';
import { TimeRangeFilter } from "@/modules/screening/components/shared/filters/TimeRangeFilter";
import { SortOrderFilter } from "@/modules/screening/components/shared/filters/SortOrderFilter";

interface CandidatesToolbarProps {
  applicationQuery: ApplicationQuery;
  stages: StagesMap;
  compactEmpty?: boolean;
}



export function ApplicationsToolbar({
  applicationQuery,
  stages,
  compactEmpty = false,
}: CandidatesToolbarProps) {

  const state = applicationQuery.state;
  const [draft, setDraft] = useState(state.appQuery ?? "");
  const [scope, setScope] = useState<"" | "parsed">(state.appScope ?? "");
  useEffect(() => { setDraft(state.appQuery ?? ""); setScope(state.appScope ?? ""); }, [state.appQuery, state.appScope]);
  const [newFilter, setNewFilter] = useState<ApplicationFilterKey | null>(null);



  const activeFilters = APPLICATION_FILTER_KEYS.filter(
    (key) => state[key] !== undefined && state[key] !== ""
  );

  const filtersToRender = newFilter && !activeFilters.includes(newFilter)
    ? [...activeFilters, newFilter]
    : activeFilters;



  return (
    <>
      <div className="flex w-full flex-col items-start gap-2">
        {!compactEmpty && <form className="flex w-full max-w-2xl items-center gap-2" onSubmit={event => {
          event.preventDefault();
          applicationQuery.setSearch(draft, scope || undefined);
        }}>
          <input className="h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm" aria-label="Search applications" placeholder="Search candidates with natural language..." maxLength={500} value={draft} onChange={event => setDraft(event.target.value)} />
          <select className="h-10 rounded-lg border px-2 text-sm" aria-label="Search scope" value={scope} onChange={event => setScope(event.target.value as "" | "parsed")}>
            <option value="">Automatic</option><option value="parsed">Resume</option>
          </select>
          <button type="submit" className="h-10 rounded-lg bg-[#0F0F0F] px-4 text-sm font-medium text-white">Search</button>
        </form>}
     


        <div className="flex flex-wrap items-center gap-1.5">

          {!compactEmpty && <>
          <SortOrderFilter
            label="Sort applications"
            value={state.appSort?.[0] ? `${state.appSort[0].field}:${state.appSort[0].direction}` : ""}
            onChange={(value) => {
              const [field, direction] = value.split(":");
              applicationQuery.setSort(field ? [{ field: field as NonNullable<typeof state.appSort>[number]["field"], direction: direction as "asc" | "desc" }] : undefined);
            }}
            options={[
              { value: "name:asc", label: "Name A–Z" },
              { value: "name:desc", label: "Name Z–A" },
              { value: "experience:desc", label: "Most experience" },
              { value: "experience:asc", label: "Least experience" },
              { value: "applied_at:desc", label: "Newest applications" },
              { value: "applied_at:asc", label: "Oldest applications" },
            ]}
          />
          <MultiSelectPopover label="Stage" options={sortedStages(stages).map(stage => ({ value: stage.name, label: stage.name, dot: stage.color }))} value={state.appStages} onChange={values => applicationQuery.setStages(values as string[])} />
          </>}
          <AddNewFilterDropDown handleFilterSelect={setNewFilter} AlreadyAppliedFilters={filtersToRender} />
          <TimeRangeFilter
            value={state.appActivityTime}
            onChange={applicationQuery.setActivityTime}
            activityTypes={["parsed"]}
            defaultActivityType="parsed"
          />
          <ExperienceRangeSelector setExperienceRange={applicationQuery.setExperience} initialRange={applicationQuery.state.appExperience} />


          {(activeFilters.length > 0 || state.appActivityTime || state.appQuery || state.appStages?.length || state.appSort?.length || (state.appExperience.min ?? 0) > 0 || (state.appExperience.max ?? 50) < 50) && (
            <button
              type="button"
              onClick={() => {
                applicationQuery.clearAll();
                setDraft('');
                setScope('');
                setNewFilter(null);
              }}
              className="cursor-pointer text-xs font-medium text-[#737373] hover:text-[#0F0F0F] underline underline-offset-2 ml-1"

            >
              Clear All
            </button>
          )}

        </div>



        {/* Filter Chips */}
        {filtersToRender.length > 0 && <div className="flex flex-wrap items-center gap-1.5">
          {filtersToRender.map((key) => (
            <FilterButton
              key={key}
              label={getFilterLabel(key)}
              value={(state[key] ?? "") as string}
              onChange={(value) =>
                applicationQuery.setFilter(key, value)
              }
              initiallyOpen={key === newFilter}
              onRemove={() => {
                applicationQuery.setFilter(key, undefined);

                if (key === newFilter) {
                  setNewFilter(null);
                }
              }}
            />
          ))}

        </div>}




      </div>
    </>
  );
}
