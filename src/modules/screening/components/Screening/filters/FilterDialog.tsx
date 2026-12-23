import { useState } from "react";
import { ChevronDown, ListFilter, Plus, X } from "lucide-react";
import { Popover } from "radix-ui";
import type { RubricCategory } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/Button";
import { FilterDropdown } from "@/modules/screening/components/shared/filters/FilterDropdown";
import {
  CRITERION_CATEGORIES,
  criterionFilterSchema,
  type CriterionFilter,
  overallScoreFilterSchema,
  type OverallScoreFilter,
  type ScreeningSearchParams,
} from "@/modules/screening/types/searchSchema";

interface FilterDialogProps {
  state: ScreeningSearchParams;
  categories: RubricCategory[];
  onChange: (overallScore: OverallScoreFilter | undefined, criteria: CriterionFilter[]) => void;
}

const OPERATORS: { value: CriterionFilter["operator"]; label: string }[] = [
  { value: "=", label: "Equals" },
  { value: "<>", label: "Not equal" },
  { value: ">", label: "Greater than" },
  { value: "<", label: "Less than" },
  { value: ">=", label: "Greater or equal" },
  { value: "<=", label: "Less or equal" },
];

type CriterionDraft = {
  selection: string;
  operator: CriterionFilter["operator"];
  value: string;
};

const OPERATOR_GROUPS = [{ options: OPERATORS }];
const OVERALL_OPERATOR_GROUPS = [{ options: OPERATORS.filter(option => option.value !== "<>") }];
const SCORE_GROUPS = [{
  options: Array.from({ length: 11 }, (_, index) => {
    const value = String(10 - index);
    return { value, label: value };
  }),
}];

function criterionKey(category: string, criterion: string) {
  return JSON.stringify([category, criterion]);
}

export function FilterDialog({ state, categories, onChange }: FilterDialogProps) {
  const [open, setOpen] = useState(false);
  const [overallOperator, setOverallOperator] = useState<OverallScoreFilter["operator"]>(">=");
  const [overallValue, setOverallValue] = useState("");
  const [rows, setRows] = useState<CriterionDraft[]>([]);

  const groups = CRITERION_CATEGORIES.map((name) => ({
    name,
    criteria: categories.find((category) => category.name === name)?.subcategories ?? [],
  })).filter((group) => group.criteria.length > 0);
  const criterionGroups = groups.map((group) => ({
    label: group.name,
    options: group.criteria.map((criterion) => ({
      value: criterionKey(group.name, criterion.name),
      label: criterion.name,
    })),
  }));
  const options = groups.flatMap((group) => group.criteria.map((criterion) => ({
    category: group.name,
    criterion: criterion.name,
    key: criterionKey(group.name, criterion.name),
  })));

  const activeCount = (state.screenOverallScore ? 1 : 0) + (state.screenCriterionFilters?.length ?? 0);

  function changeOpen(next: boolean) {
    if (next) {
      setOverallOperator(state.screenOverallScore?.operator ?? ">=");
      setOverallValue(String(state.screenOverallScore?.value ?? ""));
      setRows((state.screenCriterionFilters ?? []).map((filter) => ({
        selection: criterionKey(filter.category, filter.criterion),
        operator: filter.operator,
        value: String(filter.value),
      })));
    }
    setOpen(next);
  }

  function updateRow(index: number, changes: Partial<CriterionDraft>) {
    setRows((current) => current.map((row, i) => i === index ? { ...row, ...changes } : row));
  }

  const parsedRows = rows.map((row) => {
    const option = options.find((item) => item.key === row.selection);
    return criterionFilterSchema.safeParse({
      category: option?.category,
      criterion: option?.criterion,
      operator: row.operator,
      value: row.value === "" ? undefined : Number(row.value),
    });
  });
  const parsedOverall = overallScoreFilterSchema.safeParse({
    operator: overallOperator,
    value: overallValue === "" ? undefined : Number(overallValue),
  });
  const validOverall = overallValue === "" || parsedOverall.success;
  const canApply = validOverall && parsedRows.every((row) => row.success);

  function apply() {
    if (!canApply) return;
    onChange(parsedOverall.success ? parsedOverall.data : undefined, parsedRows.flatMap((row) => row.success ? [row.data] : []));
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button type="button" aria-label="Filter by score" className={`flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none ${activeCount ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]" : "text-[#404040] hover:bg-[#F5F5F5]"}`}>
          <ListFilter size={14} className={activeCount ? "text-[#C17A3D]" : "text-[#737373]"} />
          Score{activeCount > 0 && ` (${activeCount})`}
          <ChevronDown size={14} className={`text-[#A3A3A3] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className="z-50 max-h-[calc(100vh-5rem)] w-[calc(100vw-1rem)] max-w-[420px] overflow-y-auto rounded-lg border border-[#E5E5E5] bg-white p-2.5 shadow-md" onOpenAutoFocus={(event) => event.preventDefault()}>
          <form onSubmit={(event) => { event.preventDefault(); apply(); }}>
            <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_3.5rem_1.5rem] items-center gap-1.5">
              <span className="flex h-7 items-center px-1.5 text-[11px] font-medium text-[#404040]">Overall Score</span>
              <FilterDropdown label="Overall score operator" value={overallOperator} groups={OVERALL_OPERATOR_GROUPS} onChange={setOverallOperator} />
              <Input aria-label="Overall score" type="number" min={0} max={100} step="any" placeholder="0-100" value={overallValue} onChange={(event) => setOverallValue(event.target.value)} className="h-7 min-w-0 rounded border-[#E5E5E5] px-1.5 text-[11px] md:text-[11px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
              <button type="button" aria-label="Clear overall score" onClick={() => setOverallValue("")} className="flex size-6 cursor-pointer items-center justify-center rounded text-[#A3A3A3] hover:bg-[#F5F5F5] hover:text-[#404040] disabled:cursor-default disabled:opacity-40" disabled={overallValue === ""}>
                <X size={12} />
              </button>
            </div>
            {!validOverall && <p className="mt-1 text-[11px] text-red-600">Enter a score between 0 and 100.</p>}
            <div className="my-2.5 border-t border-[#E5E5E5]" />
            <h3 className="mb-1.5 text-xs font-medium text-[#737373]">Rubric criterion</h3>
            <div className="space-y-1.5">
              {rows.map((row, index) => (
                <div key={index} className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_3.5rem_1.5rem] items-center gap-1.5">
                  <FilterDropdown
                    label={`Criterion ${index + 1}`}
                    value={row.selection}
                    placeholder={row.selection ? "Unavailable criterion" : "Select criterion"}
                    groups={criterionGroups}
                    onChange={(selection) => updateRow(index, { selection })}
                  />
                  <FilterDropdown
                    label={`Operator ${index + 1}`}
                    value={row.operator}
                    groups={OPERATOR_GROUPS}
                    onChange={(operator) => updateRow(index, { operator })}
                  />
                  <FilterDropdown
                    label={`Criterion score ${index + 1}`}
                    value={row.value}
                    placeholder="Score"
                    groups={SCORE_GROUPS}
                    onChange={(value) => updateRow(index, { value })}
                  />
                  <button type="button" aria-label={`Remove criterion filter ${index + 1}`} onClick={() => setRows((current) => current.filter((_, i) => i !== index))} className="flex size-6 cursor-pointer items-center justify-center rounded text-[#A3A3A3] hover:bg-[#F5F5F5] hover:text-[#404040] disabled:cursor-default disabled:opacity-40">
                    <X size={12} />
                  </button>
                </div>
              ))}
              <button type="button" disabled={!options.length} onClick={() => setRows((current) => [...current, { selection: "", operator: ">=", value: "" }])} className="flex cursor-pointer items-center gap-1 rounded px-1 py-1 text-[11px] font-medium text-[#404040] hover:text-black disabled:cursor-not-allowed disabled:text-[#A3A3A3]">
                Add criterion filter <Plus size={12} />
              </button>
              {!options.length && <p className="text-[11px] text-[#737373]">No rubric criteria available.</p>}
              {rows.length > 1 && <p className="text-[11px] text-[#737373]">All criterion filters must match.</p>}
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#E5E5E5] pt-2">
              <button type="button" onClick={() => { setOverallValue(""); setOverallOperator(">="); setRows([]); }} className="cursor-pointer text-[11px] font-medium text-[#737373] hover:text-[#404040]">Clear score filters</button>
              <Button type="submit" size="xs" disabled={!canApply} className="min-w-14 rounded bg-[#171717] text-[11px] text-white hover:bg-[#262626]">Apply</Button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
