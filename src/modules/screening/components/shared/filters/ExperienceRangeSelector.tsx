import { useState } from "react";
import { BriefcaseBusiness, ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/Button";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_MIN, DEFAULT_MAX, type RangeFilter } from "@/modules/screening/types/searchSchema";

interface ExperienceRangeSelectorProps {
  setExperienceRange: (experience: RangeFilter) => void;
  min?: number;
  max?: number;
  initialRange?: RangeFilter;
}

export default function ExperienceRangeSelector({
  setExperienceRange,
  min = DEFAULT_MIN,
  max = DEFAULT_MAX,
  initialRange,
}: ExperienceRangeSelectorProps) {
  const [open, setOpen] = useState(false);
  const [committedRange, setCommittedRange] = useState<[number, number]>([min, max]);
  const appliedRange: [number, number] = initialRange
    ? [initialRange.min ?? min, initialRange.max ?? max]
    : committedRange;
  const [range, setRange] = useState<[number, number]>(appliedRange);
  const isActive = appliedRange[0] !== min || appliedRange[1] !== max;

  function changeOpen(next: boolean) {
    if (next) setRange(appliedRange);
    setOpen(next);
  }

  function applyRange(next: [number, number]) {
    setCommittedRange(next);
    setExperienceRange({ min: next[0], max: next[1] });
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none ${isActive
            ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]"
            : "text-[#404040] hover:bg-[#F5F5F5]"}`}
        >
          <BriefcaseBusiness size={14} className={isActive ? "text-[#C17A3D]" : "text-[#737373]"} />
          <span>{isActive ? `Experience: ${appliedRange[0]}–${appliedRange[1]} yrs` : "Experience"}</span>
          <ChevronDown size={14} className={`text-[#A3A3A3] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-56 rounded-lg border border-[#E5E5E5] bg-white p-2.5 shadow-md"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#737373]">Experience (yrs)</span>
            <span className="font-medium tabular-nums text-[#404040]">{range[0]}–{range[1]}</span>
          </div>
          <Slider
            min={min}
            max={max}
            step={1}
            value={range}
            onValueChange={(value) => setRange([value[0], value[1]])}
            className="my-2 [&_[data-slot=slider-thumb]]:size-2.5"
          />
          <div className="mb-2 flex items-center justify-between text-[10px] text-[#A3A3A3]">
            <span>{min}</span>
            <span>{max}+</span>
          </div>
          <div className="flex items-center justify-between border-t border-[#E5E5E5] pt-2">
            <Button type="button" variant="ghost" size="xs" onClick={() => applyRange([min, max])} className="px-1 text-[11px] text-[#737373]">
              Clear
            </Button>
            <Button type="button" size="xs" onClick={() => applyRange(range)} className="min-w-14 rounded bg-[#171717] text-[11px] text-white hover:bg-[#262626]">
              Apply
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
