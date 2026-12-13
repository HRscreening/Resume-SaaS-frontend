import type { JobCounts } from "@/modules/screening/hooks/shared/jobCounts";

interface JobCountsLineProps {
  counts: JobCounts;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/**
 * "8 resumes · 0 to screen · 7 screened · 2 voice screens done", plus
 * processing and archived notes that appear only when they apply.
 */
export function JobCountsLine({ counts }: JobCountsLineProps) {
  const parts: { text: string; tone: "plain" | "muted" }[] = [
    { text: plural(counts.resumesTotal, "resume", "resumes"), tone: "plain" },
    { text: `${counts.toScreen.toLocaleString()} to screen`, tone: "plain" },
    { text: `${counts.screened.toLocaleString()} screened`, tone: "plain" },
    { text: plural(counts.voiceDone, "voice screen done", "voice screens done"), tone: "plain" },
  ];
  if (counts.processing > 0) parts.push({ text: `${counts.processing.toLocaleString()} processing`, tone: "muted" });
  if (counts.archived > 0) parts.push({ text: `${counts.archived.toLocaleString()} archived`, tone: "muted" });

  const toneClass = { plain: "text-[#404040]", muted: "text-[#737373]" };

  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs" aria-live="polite">
      {parts.map((part, i) => (
        <span key={part.text} className={toneClass[part.tone]}>
          {i > 0 && <span aria-hidden="true" className="mr-1.5 text-[#C4C4C4]">·</span>}
          {part.text}
        </span>
      ))}
    </p>
  );
}
