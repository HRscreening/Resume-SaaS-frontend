import { cn } from "@/lib/utils";
import { freshnessLabel } from "../logic";
import type { Freshness } from "../types";

const STYLE: Record<Freshness, string> = {
  fresh: "bg-green-50 text-green-700",
  recent: "bg-emerald-50 text-emerald-700",
  stale: "bg-amber-50 text-amber-800",
  unverified: "bg-neutral-100 text-neutral-600",
};

export function FreshnessBadge({ freshness }: { freshness: Freshness }) {
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-xs font-medium", STYLE[freshness])}>{freshnessLabel(freshness)}</span>;
}
