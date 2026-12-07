import { useEffect, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, Clock3, Minus, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
          className="max-h-[calc(100vh-5rem)] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-2 shadow-lg sm:w-[32rem]"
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
              <div className="mb-4 flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Back to time presets"
                  onClick={() => setCustomMode(null)}
                  className="-ml-1 text-[#737373]"
                >
                  <ChevronLeft />
                </Button>
                <div>
                  <p className="text-sm font-semibold text-[#262626]">
                    {customMode === "from-date" && "From custom date until now"}
                    {customMode === "fixed-range" && "Custom fixed date range"}
                    {customMode === "timestamp" && "Jump to timestamp"}
                  </p>
                  <p className="text-xs text-[#737373]">Times use your local timezone</p>
                </div>
              </div>
              {customMode === "timestamp" ? (
                <>
                  <div className="relative">
                    <Clock3 className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[#A3A3A3]" />
                    <Input
                      type="text"
                      aria-label="ISO or Unix timestamp"
                      placeholder="e.g. 2026-12-02T18:24:34Z, 1796235874"
                      value={timestampInput}
                      onChange={(event) => setTimestampInput(event.target.value)}
                      className="h-9 pl-9 text-sm"
                    />
                  </div>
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
                <div className={customMode === "fixed-range" ? "grid gap-3 sm:grid-cols-2" : ""}>
                  <label className="block text-xs font-medium text-[#737373]">
                    {customMode === "fixed-range" ? "Start (inclusive)" : "Local date and time"}
                    <Input
                      type="datetime-local"
                      value={customStart}
                      onChange={(event) => setCustomStart(event.target.value)}
                      className="mt-1.5 h-9 text-sm"
                    />
                  </label>
                  {customMode === "fixed-range" && (
                    <label className="block text-xs font-medium text-[#737373]">
                      End (exclusive)
                      <Input
                        type="datetime-local"
                        value={customEnd}
                        onChange={(event) => setCustomEnd(event.target.value)}
                        className="mt-1.5 h-9 text-sm"
                      />
                    </label>
                  )}
                </div>
              )}
              <div className="mt-4 flex justify-end">
                <Button
                  type="button"
                  disabled={!customIsValid}
                  onClick={applyCustomRange}
                  className="min-w-24 bg-[#171717] text-white hover:bg-[#262626]"
                >
                  Apply
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div
                className="p-2"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#A3A3A3]">
                  Quick ranges
                  <select
                    aria-label="Quick ranges"
                    value={ACTIVITY_PRESETS.find((preset) => ACTIVITY_PRESET_LABELS[preset] === timeLabel) ?? ""}
                    onChange={(event) => selectPreset(event.target.value as ActivityPreset)}
                    className="mt-1.5 h-9 w-full rounded-md border border-[#D4D4D4] bg-white px-2.5 text-sm font-medium normal-case tracking-normal text-[#262626] outline-none focus:border-[#A3A3A3]"
                  >
                    <option value="" disabled>
                      Select a quick range
                    </option>
                    {ACTIVITY_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {ACTIVITY_PRESET_LABELS[preset]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <DropdownMenuSeparator className="my-1.5 bg-[#E5E5E5]" />
              <div className="flex items-center gap-2 rounded-lg bg-[#FAFAFA] px-2.5 py-2 text-sm text-[#262626]" onPointerDown={(event) => event.stopPropagation()}>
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

              <DropdownMenuGroup className="mt-1 grid grid-cols-2 gap-0.5">
                <DropdownMenuItem
                  onSelect={(event) => { event.preventDefault(); setCustomMode("from-date"); }}
                  className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
                >
                  <CalendarDays className="text-[#737373]" /> From date
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(event) => { event.preventDefault(); setCustomMode("fixed-range"); }}
                  className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
                >
                  <CalendarDays className="text-[#737373]" /> Date range
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuItem
                onSelect={(event) => { event.preventDefault(); setCustomMode("timestamp"); }}
                className="min-h-9 cursor-pointer rounded-md px-2.5 text-sm text-[#262626]"
              >
                <Clock3 className="text-[#737373]" /> Jump to timestamp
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
