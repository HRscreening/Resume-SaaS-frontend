import { useEffect, useState } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, Minus, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ActivityTimeFilter, ActivityType } from "@/modules/screening/types/searchSchema";
import {
  ACTIVITY_PRESETS,
  ACTIVITY_PRESET_LABELS,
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

    if (customMode === "from-date" && start) {
      onChange({ activity_type: activityType, time_min: start, time_max: new Date().toISOString() });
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
      : Boolean(startIso);

  return (
    <div className="flex items-center gap-1.5">
      <DropdownMenu open={open} onOpenChange={(next) => {
        setOpen(next);
        if (!next) setCustomMode(null);
      }}>
        <DropdownMenuTrigger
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
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="start"
          sideOffset={6}
          className="max-h-[calc(100vh-5rem)] w-72 overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-1.5 shadow-lg"
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          {activityTypes.length > 1 && (
            <>
              <div
                className="p-2"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#A3A3A3]">
                  Activity type
                  <select
                    aria-label="Activity type"
                    value={activityType}
                    onChange={(event) => changeActivity(event.target.value as ActivityType)}
                    className="mt-1.5 h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-sm font-medium normal-case tracking-normal text-[#262626] outline-none focus:border-[#A3A3A3]"
                  >
                    {activityTypes.map((type) => (
                      <option key={type} value={type}>
                        {ACTIVITY_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <DropdownMenuSeparator className="my-1 bg-[#E5E5E5]" />
            </>
          )}

          {customMode ? (
            <div className="p-2" onPointerDown={(event) => event.stopPropagation()}>
              {customMode !== "timestamp" && (
                <button
                  type="button"
                  onClick={() => setCustomMode(null)}
                  className="mb-3 flex items-center gap-1 text-xs font-medium text-[#737373] hover:text-[#262626]"
                >
                  <ChevronLeft size={14} /> Back
                </button>
              )}
              <p className="mb-3 text-sm font-medium text-[#262626]">
                {customMode === "from-date" && "From custom date until now"}
                {customMode === "fixed-range" && "Custom fixed date range"}
                {customMode === "timestamp" && "Jump to timestamp"}
              </p>
              {customMode === "timestamp" ? (
                <>
                  <input
                    type="text"
                    aria-label="ISO or Unix timestamp"
                    placeholder="e.g. 2026-12-02T18:24:34Z, 1796235874"
                    value={timestampInput}
                    onChange={(event) => setTimestampInput(event.target.value)}
                    className="h-9 w-full rounded-md border border-[#D4D4D4] px-2 text-sm text-[#262626] outline-none placeholder:text-[#A3A3A3] focus:border-[#A3A3A3]"
                  />
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#262626]">
                    <span className="font-medium">Window:</span>
                    <select
                      aria-label="Timestamp window"
                      value={timestampWindow}
                      onChange={(event) => setTimestampWindow(Number(event.target.value))}
                      className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 outline-none focus:border-[#A3A3A3]"
                    >
                      <option value={5}>5 min</option>
                      <option value={10}>10 min</option>
                      <option value={60}>1 hour</option>
                    </select>
                    <select
                      aria-label="Timestamp window position"
                      value={timestampPosition}
                      onChange={(event) => setTimestampPosition(event.target.value as TimestampWindowPosition)}
                      className="h-8 rounded-md border border-[#D4D4D4] bg-white px-2 outline-none focus:border-[#A3A3A3]"
                    >
                      <option value="before">before</option>
                      <option value="around">around</option>
                      <option value="after">after</option>
                    </select>
                  </div>
                </>
              ) : (
                <label className="block text-xs text-[#737373]">
                  {customMode === "fixed-range" ? "Start (inclusive)" : "Local date and time"}
                  <input
                    type="datetime-local"
                    value={customStart}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className="mt-1 h-9 w-full rounded-md border border-[#D4D4D4] px-2 text-sm text-[#262626] outline-none focus:border-[#A3A3A3]"
                  />
                </label>
              )}
              {customMode === "fixed-range" && (
                <label className="mt-3 block text-xs text-[#737373]">
                  End (exclusive)
                  <input
                    type="datetime-local"
                    value={customEnd}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className="mt-1 h-9 w-full rounded-md border border-[#D4D4D4] px-2 text-sm text-[#262626] outline-none focus:border-[#A3A3A3]"
                  />
                </label>
              )}
              {customMode === "timestamp" ? (
                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomMode(null)}
                    className="flex h-8 items-center gap-1 rounded-md border border-[#D4D4D4] px-2.5 text-xs font-medium text-[#404040] hover:bg-[#F5F5F5]"
                  >
                    <ChevronLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    disabled={!customIsValid}
                    onClick={applyCustomRange}
                    className="h-8 rounded-md border border-[#E4A853] px-3 text-xs font-medium text-[#737373] hover:bg-[#FFF8EE] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Apply
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!customIsValid}
                  onClick={applyCustomRange}
                  className="mt-4 h-8 w-full rounded-md bg-[#171717] text-xs font-medium text-white hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Apply
                </button>
              )}
            </div>
          ) : (
            <>
              {ACTIVITY_PRESETS.map((preset) => {
                const label = ACTIVITY_PRESET_LABELS[preset];
                return (
                  <DropdownMenuItem
                    key={preset}
                    onSelect={() => selectPreset(preset)}
                    className="flex min-h-9 cursor-pointer items-center justify-between rounded-md px-2.5 text-sm text-[#262626] focus:bg-[#F1F1F1] focus:text-[#171717]"
                  >
                    <span>{label}</span>
                    {timeLabel === label && <Check size={14} className="text-[#C17A3D]" />}
                  </DropdownMenuItem>
                );
              })}

              <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-[#262626]" onPointerDown={(event) => event.stopPropagation()}>
                <span className="shrink-0">In the last</span>
                <div className="flex h-8 items-center rounded-md border border-[#D4D4D4] bg-white">
                  <button
                    type="button"
                    aria-label="Decrease time amount"
                    onClick={() => updateRelativeRange(Math.max(1, amount - 1), unit)}
                    className="flex h-full w-7 items-center justify-center text-[#737373] hover:bg-[#F5F5F5]"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-7 text-center tabular-nums">{amount}</span>
                  <button
                    type="button"
                    aria-label="Increase time amount"
                    onClick={() => updateRelativeRange(Math.min(999, amount + 1), unit)}
                    className="flex h-full w-7 items-center justify-center text-[#737373] hover:bg-[#F5F5F5]"
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <select
                  aria-label="Time unit"
                  value={unit}
                  onChange={(event) => updateRelativeRange(amount, event.target.value as TimeUnit)}
                  className="h-8 min-w-0 flex-1 rounded-md border border-[#D4D4D4] bg-white px-2 text-sm outline-none focus:border-[#A3A3A3]"
                >
                  {UNITS.map((option) => <option key={option}>{option}</option>)}
                </select>
              </div>

              <DropdownMenuSeparator className="my-1 bg-[#E5E5E5]" />
              <DropdownMenuItem
                onSelect={(event) => { event.preventDefault(); setCustomMode("from-date"); }}
                className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
              >
                From custom date until now...
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(event) => { event.preventDefault(); setCustomMode("fixed-range"); }}
                className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
              >
                Custom fixed date range...
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-[#E5E5E5]" />
              <DropdownMenuItem
                onSelect={(event) => { event.preventDefault(); setCustomMode("timestamp"); }}
                className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
              >
                Jump to timestamp...
              </DropdownMenuItem>
              {value && (
                <>
                  <DropdownMenuSeparator className="my-1 bg-[#E5E5E5]" />
                  <DropdownMenuItem
                    onSelect={() => { onChange(null); setTimeLabel(null); closeMenu(); }}
                    className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#B42318] focus:bg-[#FEF3F2] focus:text-[#B42318]"
                  >
                    Clear time filter
                  </DropdownMenuItem>
                </>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
