import { formatScore, scoreExplanation } from "../scoreExplain";
import type { ScoreBreakdown } from "../types";

/** "Why this score": each factor's points out of its weight, with the evidence behind it. */
export function ScoreExplanation({ breakdown }: { breakdown: ScoreBreakdown | null | undefined }) {
  const explanation = scoreExplanation(breakdown);
  if (!explanation) return null;
  return (
    <section className="space-y-3 rounded-xl border border-[#EEECE8] p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">Why this score</h3>
        <span className="text-sm font-semibold tabular-nums">{formatScore(explanation.total)} / 100</span>
      </div>
      {explanation.note && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{explanation.note}</p>
      )}
      <ul className="space-y-3">
        {explanation.rows.map((row) => (
          <li key={row.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{row.label}</span>
              <span className="tabular-nums text-[#5C5C5C]">{formatScore(row.points)} / {row.weight}</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#F3F1ED]" aria-hidden>
              <div className="h-1.5 rounded-full bg-[#C85A17]" style={{ width: `${row.percent}%` }} />
            </div>
            {row.reason && <p className="text-xs text-[#737373]">{row.reason}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
