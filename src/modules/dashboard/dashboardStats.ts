import type { Screening } from "@/modules/screening/types/screening.type";
import { toCredit } from "@/modules/subscription/credits";

type JobCounts = Pick<Screening, "parsed_cnt" | "screened_cnt" | "received_cnt" | "processing_cnt" | "failed_cnt" | "voice_done_cnt">;

export interface PipelineTotals {
  jobs: number;
  /** Every resume uploaded, whatever its state. */
  received: number;
  /** Read, waiting to be scored. */
  readyToScreen: number;
  screened: number;
  /** Uploaded, not yet read or scored. */
  processing: number;
  failed: number;
  /** Candidates who finished a voice screen. */
  voiceDone: number;
}

/** All-time pipeline across the given jobs, one number per stage. */
export function pipelineTotals(jobs: readonly JobCounts[]): PipelineTotals {
  return jobs.reduce<PipelineTotals>(
    (totals, job) => ({
      jobs: totals.jobs + 1,
      // Older API builds send only parsed and scored counts.
      received: totals.received + (job.received_cnt ?? job.parsed_cnt + job.screened_cnt),
      readyToScreen: totals.readyToScreen + job.parsed_cnt,
      screened: totals.screened + job.screened_cnt,
      processing: totals.processing + (job.processing_cnt ?? 0),
      failed: totals.failed + (job.failed_cnt ?? 0),
      voiceDone: totals.voiceDone + (job.voice_done_cnt ?? 0),
    }),
    { jobs: 0, received: 0, readyToScreen: 0, screened: 0, processing: 0, failed: 0, voiceDone: 0 },
  );
}

export interface CreditLine {
  key: string;
  credits: number;
}

/**
 * Credits spent per feature this period, biggest first. Any credits used that
 * the per-feature log doesn't account for appear as "other", so the lines add
 * up to the total used.
 */
export function creditBreakdown(
  byFeature: Record<string, number | string> | undefined,
  totalUsed: number,
): CreditLine[] {
  if (!byFeature) return [];
  const lines = Object.entries(byFeature)
    .map(([key, value]) => ({ key, credits: toCredit(value) }))
    .filter((line) => line.credits > 0)
    .sort((a, b) => b.credits - a.credits);
  const itemised = lines.reduce((sum, line) => sum + line.credits, 0);
  const other = Math.round((totalUsed - itemised) * 100) / 100;
  return other > 0 ? [...lines, { key: "other", credits: other }] : lines;
}
