import {
  FileText,
  BriefcaseBusiness,
  Layers3,
  Loader2,
  Phone,
  Search,
  Sparkles,
  UserRound,
  Video,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatRelativeDate } from "@/lib/utils";
import { useScreeningActivityQuery } from "@/modules/screening/hooks/screening/queries/activity.query";
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import type {
  ScreeningActivity,
  ScreeningActivityCategory,
} from "@/modules/screening/types/screening.type";

type ActivityDrawerProps = {
  screeningId: string;
};

const SCREENING_CATEGORY_META: Record<ScreeningActivityCategory, { label: string; icon: React.ReactNode }> = {
  JOB: { label: "Job", icon: <BriefcaseBusiness size={15} /> },
  APPLICATIONS: { label: "Applications", icon: <Layers3 size={15} /> },
  PARSING: { label: "Parsing", icon: <FileText size={15} /> },
  SCORING: { label: "Scoring", icon: <Sparkles size={15} /> },
  VOICE: { label: "Voice", icon: <Phone size={15} /> },
  INTERVIEW: { label: "Interview", icon: <Video size={15} /> },
  SOURCING: { label: "Sourcing", icon: <Search size={15} /> },
};

function categoryMeta(category: string): { label: string; icon: React.ReactNode } {
  return SCREENING_CATEGORY_META[category as ScreeningActivityCategory]
    ?? { label: "Activity", icon: <UserRound size={15} /> };
}

function absoluteTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ActivityRow({
  activity,
}: {
  activity: ScreeningActivity;
}) {
  const meta = categoryMeta(activity.category);
  return (
    <div className="relative flex w-full gap-3 border-b border-[#E8E5DF] bg-white px-5 py-4 text-left">
    <>
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F3EE] text-[#6F3518]">
        {meta.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className="mt-0.5 block text-sm leading-5 text-[#404040]">
            {activity.message}
          </span>
        </span>
        <span className="mt-2 flex items-center gap-2 text-[11px] text-[#737373]">
          <span>{meta.label}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={activity.occurred_at} title={absoluteTime(activity.occurred_at)}>
            {formatRelativeDate(activity.occurred_at)}
          </time>
        </span>
      </span>
      </>
    </div>
  );
}

function FeedState({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  empty: boolean;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-20 text-[#737373]">
        <Loader2 size={20} className="animate-spin" />
        <span className="ml-2 text-sm">Loading activity…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-sm font-medium text-red-700">Couldn’t load activity.</p>
        <button type="button" onClick={onRetry} className="mt-3 rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs font-medium hover:bg-[#F5F3EE]">
          Try again
        </button>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#404040]">No activity yet</p>
        <p className="mt-1 text-xs text-[#737373]">Candidate updates will appear here.</p>
      </div>
    );
  }
  return null;
}

export default function ActivityDrawer({ screeningId }: ActivityDrawerProps) {
  const { search, closeActivity } = useScreeningDetailsNavigation();
  const open = search.activityOpen === 1 || search.activityOpen === "1";
  const query = useScreeningActivityQuery(screeningId, open);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) closeActivity(); }} modal={false}>
      <SheetContent
        showOverlay={false}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="!w-full gap-0 overflow-hidden p-0 !z-40 sm:!max-w-[600px]"
      >
        <SheetHeader className="shrink-0 border-b border-[#E8E5DF] px-5 py-5 pr-14">
          <div className="flex items-center gap-2">
            <div>
              <SheetTitle className="text-base font-semibold text-[#0F0F0F]">
                Activity
              </SheetTitle>
              <p className="mt-0.5 text-xs text-[#737373]">
                Job-wide updates for this screening
              </p>
            </div>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <FeedState
            loading={query.isLoading}
            error={query.isError}
            empty={!query.isLoading && !query.isError && items.length === 0}
            onRetry={() => { void query.refetch(); }}
          />

          {items.map((activity) => (
            <ActivityRow
              key={activity.id}
              activity={activity}
            />
          ))}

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
      </SheetContent>
    </Sheet>
  );
}
