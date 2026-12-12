import type { ActivityTimeFilter, ActivityType } from "@/modules/screening/types/searchSchema";
import { isAfter, subMonths, subYears } from "date-fns";

export const ACTIVITY_PRESETS = [
  "today",
  "yesterday",
  "last-hour",
  "last-24-hours",
  "last-7-days",
  "last-14-days",
  "last-30-days",
  "last-90-days",
  "last-180-days",
  "last-week",
  "last-month",
  "this-week",
  "this-month",
  "this-year",
  "all-time",
] as const;

export type ActivityPreset = (typeof ACTIVITY_PRESETS)[number];

export const ACTIVITY_PRESET_LABELS: Record<ActivityPreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "last-hour": "Last hour",
  "last-24-hours": "Last 24 hours",
  "last-7-days": "Last 7 days",
  "last-14-days": "Last 14 days",
  "last-30-days": "Last 30 days",
  "last-90-days": "Last 90 days",
  "last-180-days": "Last 180 days",
  "last-week": "Last week",
  "last-month": "Last month",
  "this-week": "This week",
  "this-month": "This month",
  "this-year": "This year",
  "all-time": "All time",
};

function startOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function startOfLocalWeek(value: Date): Date {
  const day = startOfLocalDay(value);
  const daysSinceMonday = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - daysSinceMonday);
  return day;
}

function iso(value: Date | null): string | null {
  return value?.toISOString() ?? null;
}

export function resolveActivityPreset(
  preset: ActivityPreset,
  activityType: ActivityType,
  now = new Date(),
): ActivityTimeFilter {
  let min: Date | null = null;
  let max: Date | null | undefined = now;

  switch (preset) {
    case "today": {
      min = startOfLocalDay(now);
      max = new Date(min);
      max.setDate(max.getDate() + 1);
      break;
    }
    case "yesterday": {
      max = startOfLocalDay(now);
      min = new Date(max);
      min.setDate(min.getDate() - 1);
      break;
    }
    case "last-hour":
      min = new Date(now.getTime() - 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-24-hours":
      min = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-7-days":
      min = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-14-days":
      min = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-30-days":
      min = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-90-days":
      min = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-180-days":
      min = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      max = undefined;
      break;
    case "last-week": {
      max = startOfLocalWeek(now);
      min = new Date(max);
      min.setDate(min.getDate() - 7);
      break;
    }
    case "last-month":
      max = new Date(now.getFullYear(), now.getMonth(), 1);
      min = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      break;
    case "this-week": {
      min = startOfLocalWeek(now);
      max = new Date(min);
      max.setDate(max.getDate() + 7);
      break;
    }
    case "this-month":
      min = new Date(now.getFullYear(), now.getMonth(), 1);
      max = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      break;
    case "this-year":
      min = new Date(now.getFullYear(), 0, 1);
      max = new Date(now.getFullYear() + 1, 0, 1);
      break;
    case "all-time":
      min = null;
      max = null;
      break;
  }

  return {
    activity_type: activityType,
    time_min: iso(min),
    ...(max === undefined ? {} : { time_max: iso(max) }),
  };
}

export function resolveRelativeActivityTime(
  amount: number,
  unit: "minutes" | "hours" | "days" | "weeks" | "months" | "years",
  activityType: ActivityType,
  now = new Date(),
): ActivityTimeFilter {
  const elapsedMilliseconds = {
    minutes: 60 * 1000,
    hours: 60 * 60 * 1000,
    days: 24 * 60 * 60 * 1000,
    weeks: 7 * 24 * 60 * 60 * 1000,
  } as const;

  const min = unit === "months"
    ? subMonths(now, amount)
    : unit === "years"
      ? subYears(now, amount)
      : new Date(now.getTime() - amount * elapsedMilliseconds[unit]);

  return {
    activity_type: activityType,
    time_min: min.toISOString(),
  };
}

export function localDateTimeToIso(value: string): string | null {
  if (!value) return null;
  // A datetime-local input intentionally has no timezone suffix. The Date
  // constructor interprets it in the browser's local timezone; toISOString()
  // then converts that exact instant to UTC for the API.
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isPastOrPresentLocalDateTime(
  value: string,
  now = new Date(),
): boolean {
  const iso = localDateTimeToIso(value);
  return Boolean(iso && !isAfter(new Date(iso), now));
}

export function normalizeActivityTimeForApi(
  value?: ActivityTimeFilter | null,
): ActivityTimeFilter | null {
  if (!value) return null;

  const normalizeBoundary = (boundary?: string | null): string | null => {
    if (boundary == null || boundary === "") return null;
    return parseTimestampInput(boundary)?.toISOString() ?? null;
  };

  const normalized: ActivityTimeFilter = {
    activity_type: value.activity_type,
  };

  if ("time_min" in value) normalized.time_min = normalizeBoundary(value.time_min);
  if ("time_max" in value) normalized.time_max = normalizeBoundary(value.time_max);

  return normalized;
}

export type TimestampWindowPosition = "before" | "around" | "after";

export function parseTimestampInput(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric)) return null;
    // Unix timestamps are commonly copied in seconds (10 digits) or
    // milliseconds (13 digits). Values below 1e12 are treated as seconds.
    const milliseconds = Math.abs(numeric) < 1_000_000_000_000
      ? numeric * 1000
      : numeric;
    const date = new Date(milliseconds);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function resolveTimestampWindow(
  input: string,
  windowMinutes: number,
  position: TimestampWindowPosition,
  activityType: ActivityType,
): ActivityTimeFilter | null {
  const timestamp = parseTimestampInput(input);
  if (!timestamp) return null;

  const windowMs = windowMinutes * 60 * 1000;
  const timestampMs = timestamp.getTime();
  const min = position === "after" ? timestampMs : timestampMs - windowMs;
  const max = position === "before" ? timestampMs : timestampMs + windowMs;

  return {
    activity_type: activityType,
    time_min: new Date(min).toISOString(),
    time_max: new Date(max).toISOString(),
  };
}
