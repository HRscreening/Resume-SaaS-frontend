import { useEffect, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, Clock3, Minus, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { FilterDropdown } from "@/modules/screening/components/shared/filters/FilterDropdown";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import type { ActivityTimeFilter, ActivityType } from "@/modules/screening/types/searchSchema";
import {
  ACTIVITY_PRESETS,
  ACTIVITY_PRESET_LABELS,
  isPastOrPresentLocalDateTime,
  localDateTimeToIso,
  parseTimestampInput,
  resolveActivityPreset,
  resolveRelativeActivityTime,
  resolveTimestampWindow,
  type TimestampWindowPosition,
  type ActivityPreset,
} from "@/modules/screening/utils/activityTime";

const UNITS = ["minutes", "hours", "days", "weeks", "months", "years"] as const;
type TimeUnit = (typeof UNITS)[number];
type CustomMode = "from-date" | "fixed-range" | "timestamp" | null;

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  parsed: "Parsed",
  scored: "Scored",
  voice: "Voice",
  interview: "Interview",
};

interface TimeRangeFilterProps {
  value?: ActivityTimeFilter | null;
  onChange: (value: ActivityTimeFilter | null) => void;
  activityTypes: readonly ActivityType[];
  defaultActivityType: ActivityType;
}

function fallbackRangeLabel(value?: ActivityTimeFilter | null): string | null {
  if (!value) return null;
  if (value.time_min == null && value.time_max == null) return "All time";
  return "Custom range";
}

export function TimeRangeFilter({
  value,
  onChange,
  activityTypes,
  defaultActivityType,
}: TimeRangeFilterProps) {
  const [open, setOpen] = useState(false);
  const [timeLabel, setTimeLabel] = useState<string | null>(() => fallbackRangeLabel(value));
  const [activityType, setActivityType] = useState<ActivityType>(value?.activity_type ?? defaultActivityType);
  const [amount, setAmount] = useState(1);
  const [unit, setUnit] = useState<TimeUnit>("hours");
  const [customMode, setCustomMode] = useState<CustomMode>(null);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [timestampInput, setTimestampInput] = useState("");
  const [timestampWindow, setTimestampWindow] = useState(5);
  const [timestampPosition, setTimestampPosition] = useState<TimestampWindowPosition>("around");

  useEffect(() => {
    if (!value) setTimeLabel(null);
    setActivityType(value?.activity_type ?? defaultActivityType);
  }, [defaultActivityType, value]);

  function closeMenu() {
    setCustomMode(null);
    setOpen(false);
  }

  function selectPreset(preset: ActivityPreset) {
    onChange(resolveActivityPreset(preset, activityType));
    setTimeLabel(ACTIVITY_PRESET_LABELS[preset]);
    closeMenu();
  }

  function updateRelativeRange(nextAmount: number, nextUnit: TimeUnit) {
    setAmount(nextAmount);
    setUnit(nextUnit);
    setTimeLabel(`In the last ${nextAmount} ${nextUnit}`);
    onChange(resolveRelativeActivityTime(nextAmount, nextUnit, activityType));
  }

  function changeActivity(next: ActivityType) {
    setActivityType(next);
    if (value) onChange({ ...value, activity_type: next });
  }

  function applyCustomRange() {
    const start = localDateTimeToIso(customStart);
    const end = localDateTimeToIso(customEnd);

    if (customMode === "from-date" && start && isPastOrPresentLocalDateTime(customStart)) {
      onChange({ activity_type: activityType, time_min: start });
      setTimeLabel("From custom date");
      closeMenu();
    }

    if (customMode === "fixed-range" && start && end && start < end) {
      onChange({ activity_type: activityType, time_min: start, time_max: end });
      setTimeLabel("Custom date range");
      closeMenu();
    }

    if (customMode === "timestamp") {
      const range = resolveTimestampWindow(
        timestampInput,
        timestampWindow,
        timestampPosition,
        activityType,
      );
      if (range) {
        onChange(range);
        setTimeLabel(`${timestampWindow < 60 ? `${timestampWindow} min` : "1 hour"} ${timestampPosition}`);
        closeMenu();
      }
    }
  }

  const startIso = localDateTimeToIso(customStart);
  const endIso = localDateTimeToIso(customEnd);
  const customIsValid = customMode === "fixed-range"
    ? Boolean(startIso && endIso && startIso < endIso)
    : customMode === "timestamp"
      ? Boolean(parseTimestampInput(timestampInput))
      : isPastOrPresentLocalDateTime(customStart);

  return (
    <div className="flex items-center gap-1.5">
      <Popover.Root open={open} onOpenChange={(next) => {
        setOpen(next);
        if (!next) setCustomMode(null);
      }}>
        <Popover.Trigger
          aria-label="Filter by activity time"
          className={`flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none transition-colors ${
            value
              ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]"
              : "text-[#404040] hover:bg-[#F5F5F5]"
          }`}
        >
          <CalendarDays size={14} className={value ? "text-[#C17A3D]" : "text-[#737373]"} />
          <span className="max-w-40 truncate">{timeLabel ?? "Time"}</span>
          <ChevronDown size={14} className={`text-[#A3A3A3] transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 max-h-[calc(100vh-5rem)] w-[calc(100vw-1rem)] max-w-[320px] overflow-y-auto rounded-lg border border-[#E5E5E5] bg-white p-2.5 shadow-md"
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            {activityTypes.length > 1 && (
              <div className="mb-2.5 space-y-1 border-b border-[#E5E5E5] pb-2.5">
                <p className="text-[11px] font-medium text-[#737373]">Activity type</p>
                <FilterDropdown
                  label="Activity type"
                  value={activityType}
                  groups={[{ options: activityTypes.map((type) => ({ value: type, label: ACTIVITY_LABELS[type] })) }]}
                  onChange={changeActivity}
                />
              </div>
            )}

            {customMode ? (
              <div className="space-y-2">
                <div className="mb-2 flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Back to time presets"
                    onClick={() => setCustomMode(null)}
                    className="-ml-1 text-[#737373]"
                  >
                    <ChevronLeft />
                  </Button>
                  <div>
                    <p className="text-xs font-medium text-[#262626]">
                      {customMode === "from-date" && "From custom date until now"}
                      {customMode === "fixed-range" && "Custom fixed date range"}
                      {customMode === "timestamp" && "Jump to timestamp"}
                    </p>
                    <p className="text-[11px] text-[#737373]">Times use your local timezone</p>
                  </div>
                </div>
                {customMode === "timestamp" ? (
                  <>
                    <div className="relative">
                      <Clock3 className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-[#A3A3A3]" />
                      <Input
                        type="text"
                        aria-label="ISO or Unix timestamp"
                        placeholder="e.g. 2026-12-02T18:24:34Z, 1796235874"
                        value={timestampInput}
                        onChange={(event) => setTimestampInput(event.target.value)}
                        className="h-7 rounded pl-7 text-[11px] md:text-[11px]"
                      />
                    </div>
                    <div className="mt-2 grid grid-cols-[auto_1fr_1fr] items-center gap-1.5 text-[11px] text-[#404040]">
                      <span className="font-medium">Window</span>
                      <FilterDropdown
                        label="Timestamp window"
                        value={String(timestampWindow)}
                        groups={[{ options: [{ value: "5", label: "5 min" }, { value: "10", label: "10 min" }, { value: "60", label: "1 hour" }] }]}
                        onChange={(next) => setTimestampWindow(Number(next))}
                      />
                      <FilterDropdown
                        label="Timestamp window position"
                        value={timestampPosition}
                        groups={[{ options: ["before", "around", "after"].map((position) => ({ value: position as TimestampWindowPosition, label: position })) }]}
                        onChange={setTimestampPosition}
                      />
                    </div>
                  </>
                ) : (
                  <div className={customMode === "fixed-range" ? "grid gap-2" : ""}>
                    <label className="block text-[11px] font-medium text-[#737373]">
                      {customMode === "fixed-range" ? "Start (inclusive)" : "Local date and time"}
                      <Input
                        type="datetime-local"
                        value={customStart}
                        onChange={(event) => setCustomStart(event.target.value)}
                        className="mt-1 h-7 rounded text-[11px] md:text-[11px]"
                      />
                    </label>
                    {customMode === "fixed-range" && (
                      <label className="block text-[11px] font-medium text-[#737373]">
                        End (exclusive)
                        <Input
                          type="datetime-local"
                          value={customEnd}
                          onChange={(event) => setCustomEnd(event.target.value)}
                          className="mt-1 h-7 rounded text-[11px] md:text-[11px]"
                        />
                      </label>
                    )}
                  </div>
                )}
                <div className="mt-2 flex justify-end">
                  <Button
                    type="button"
                    disabled={!customIsValid}
                    onClick={applyCustomRange}
                    size="xs"
                    className="min-w-14 rounded bg-[#171717] text-[11px] text-white hover:bg-[#262626]"
                  >
                    Apply
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-2 space-y-1">
                  <p className="text-[11px] font-medium text-[#737373]">Quick ranges</p>
                  <FilterDropdown
                    label="Quick ranges"
                    value={ACTIVITY_PRESETS.find((preset) => ACTIVITY_PRESET_LABELS[preset] === timeLabel) ?? ""}
                    placeholder="Select a quick range"
                    groups={[{ options: ACTIVITY_PRESETS.map((preset) => ({ value: preset, label: ACTIVITY_PRESET_LABELS[preset] })) }]}
                    onChange={(preset) => selectPreset(preset as ActivityPreset)}
                  />
                </div>

                <div className="flex items-center gap-1.5 rounded bg-[#FAFAFA] p-1.5 text-[11px] text-[#404040]">
                  <span className="shrink-0">In the last</span>
                  <div className="flex h-7 items-center rounded border border-[#E5E5E5] bg-white">
                    <button
                      type="button"
                      aria-label="Decrease time amount"
                      onClick={() => updateRelativeRange(Math.max(1, amount - 1), unit)}
                      className="flex h-full w-6 items-center justify-center text-[#737373] hover:bg-[#F5F5F5]"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-6 text-center tabular-nums">{amount}</span>
                    <button
                      type="button"
                      aria-label="Increase time amount"
                      onClick={() => updateRelativeRange(Math.min(999, amount + 1), unit)}
                      className="flex h-full w-6 items-center justify-center text-[#737373] hover:bg-[#F5F5F5]"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <FilterDropdown
                      label="Time unit"
                      value={unit}
                      groups={[{ options: UNITS.map((option) => ({ value: option, label: option })) }]}
                      onChange={(next) => updateRelativeRange(amount, next)}
                    />
                  </div>
                </div>

                <div className="mt-1.5 grid grid-cols-2 gap-1">
                  <Button type="button" variant="ghost" size="xs"
                    onClick={() => setCustomMode("from-date")}
                    className="h-7 w-full cursor-pointer justify-start rounded px-1.5 text-[11px] text-[#404040]"
                  >
                    <CalendarDays className="size-3 text-[#737373]" /> From date
                  </Button>
                  <Button type="button" variant="ghost" size="xs"
                    onClick={() => setCustomMode("fixed-range")}
                    className="h-7 w-full cursor-pointer justify-start rounded px-1.5 text-[11px] text-[#404040]"
                  >
                    <CalendarDays className="size-3 text-[#737373]" /> Date range
                  </Button>
                </div>
                <Button type="button" variant="ghost" size="xs"
                  onClick={() => setCustomMode("timestamp")}
                  className="h-7 w-full cursor-pointer justify-start rounded px-1.5 text-[11px] text-[#404040]"
                >
                  <Clock3 className="size-3 text-[#737373]" /> Jump to timestamp
                </Button>
                {value && (
                  <>
                    <div className="my-1.5 border-t border-[#E5E5E5]" />
                    <Button type="button" variant="ghost" size="xs"
                      onClick={() => { onChange(null); setTimeLabel(null); closeMenu(); }}
                      className="h-7 w-full cursor-pointer justify-start rounded px-1.5 text-[11px] text-[#B42318] hover:bg-[#FEF3F2] hover:text-[#B42318]"
                    >
                      Clear time filter
                    </Button>
                  </>
                )}
              </>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
