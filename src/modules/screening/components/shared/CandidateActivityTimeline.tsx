import type { ReactNode } from "react";
import { FileText, Loader2, Phone, Sparkles, UserRound, Video } from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";
import { useCandidateActivityQuery } from "@/modules/screening/hooks/screening/queries/activity.query";
import type {
  ApplicationActivity,
  ApplicationActivityCategory,
} from "@/modules/screening/types/screening.type";

const CATEGORY_META: Record<ApplicationActivityCategory, { label: string; icon: ReactNode }> = {
  APPLICATION: { label: "Application", icon: <UserRound size={15} /> },
  PARSING: { label: "Parsing", icon: <FileText size={15} /> },
  SCORING: { label: "Scoring", icon: <Sparkles size={15} /> },
  VOICE_CALL: { label: "Voice call", icon: <Phone size={15} /> },
  INTERVIEW: { label: "Interview", icon: <Video size={15} /> },
};

function absoluteTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function TimelineItem({ activity }: { activity: ApplicationActivity }) {
  const meta = CATEGORY_META[activity.category] ?? {
    label: "Activity",
    icon: <UserRound size={15} />,
  };

  return (
    <div className="flex gap-3 border-b border-[#E8E5DF] px-6 py-4 last:border-b-0">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F3EE] text-[#6F3518]">
        {meta.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-5 text-[#404040]">{activity.message}</p>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-[#737373]">
          <span>{meta.label}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={activity.occurred_at} title={absoluteTime(activity.occurred_at)}>
            {formatRelativeDate(activity.occurred_at)}
          </time>
        </div>
      </div>
    </div>
  );
}

export default function CandidateActivityTimeline({
  screeningId,
  resumeId,
  enabled,
  source = "screening",
}: {
  screeningId: string;
  resumeId: string;
  enabled: boolean;
  source?: "screening" | "application";
}) {
  const query = useCandidateActivityQuery(screeningId, resumeId, enabled, source);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  if (query.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-20 text-[#737373]">
        <Loader2 size={20} className="animate-spin" />
        <span className="ml-2 text-sm">Loading activity…</span>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-sm font-medium text-red-700">Couldn’t load candidate activity.</p>
        <button
          type="button"
          onClick={() => { void query.refetch(); }}
          className="mt-3 rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs font-medium hover:bg-[#F5F3EE]"
        >
          Try again
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#404040]">No activity yet</p>
        <p className="mt-1 text-xs text-[#737373]">Updates for this candidate will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      {items.map((activity) => <TimelineItem key={activity.id} activity={activity} />)}
      {query.hasNextPage && (
        <div className="flex justify-center px-5 py-5">
          <button
            type="button"
            onClick={() => { void query.fetchNextPage(); }}
            disabled={query.isFetchingNextPage}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4D4D4] px-4 py-2 text-xs font-medium text-[#404040] hover:bg-[#F5F3EE] disabled:opacity-60"
          >
            {query.isFetchingNextPage && <Loader2 size={13} className="animate-spin" />}
            {query.isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
