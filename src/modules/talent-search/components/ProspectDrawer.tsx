import { useState } from "react";
import { formatScore } from "../scoreExplain";
import { Check, Minus, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FIT_LABEL, SWITCH_LABEL, formatMonths, lastCheckedLabel, sourceLabel } from "../logic";
import { canStop, outreachLabel } from "../outreach";
import type { Freshness, OutreachStatus, SearchResult } from "../types";
import { FreshnessBadge } from "./FreshnessBadge";
import { LinkedInIcon } from "./LinkedInIcon";
import { ProspectAvatar } from "./ProspectAvatar";
import { RevealButton } from "./RevealButton";
import { ScoreExplanation } from "./ScoreExplanation";

interface ProspectDrawerProps {
  result: SearchResult | null;
  mustHaves: string[];
  showRaw: boolean;
  onClose: () => void;
  onForget?: (prospectId: string) => void;
  forgetting?: boolean;
  forgetError?: string | null;
  outreach?: OutreachStatus | null;
  onStopOutreach?: (enrollmentId: string) => void;
  stoppingOutreach?: boolean;
  stopOutreachError?: string | null;
}

function dateRange(start?: string | null, end?: string | null, current?: boolean) {
  const fmt = (d?: string | null) => (d ? d.slice(0, 7) : "");
  return `${fmt(start) || "?"} to ${current || !end ? "now" : fmt(end)}`;
}

export function FreshnessLine({ freshness, refreshedAt, sources, needsReview }: { freshness: Freshness; refreshedAt: string | null; sources: string[]; needsReview: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-[#737373]">
      <FreshnessBadge freshness={freshness} />
      <span>{lastCheckedLabel(refreshedAt, sources)}</span>
      {needsReview && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">Needs review</span>}
    </p>
  );
}

export function ProspectDrawer({ result, mustHaves, showRaw, onClose, onForget, forgetting, forgetError, outreach, onStopOutreach, stoppingOutreach, stopOutreachError }: ProspectDrawerProps) {
  const [rawOpen, setRawOpen] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);
  return (
    <Sheet open={!!result} onOpenChange={(open) => { if (!open) { setRawOpen(false); setConfirmForget(false); onClose(); } }}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        {result && (
          <>
            <SheetHeader>
              <div className="flex items-start gap-4">
                <ProspectAvatar name={result.full_name} photoUrl={result.photo_url} size="lg" />
                <div className="min-w-0 space-y-1">
                  <SheetTitle className="flex items-center gap-2">
                    {result.full_name ?? "Name hidden"}
                    {result.linkedin_url && (
                      <a href={result.linkedin_url} target="_blank" rel="noreferrer" className="text-[#0A66C2]" aria-label="LinkedIn profile">
                        <LinkedInIcon />
                      </a>
                    )}
                  </SheetTitle>
                  <p className="text-sm text-[#3D3D3D]">{result.headline ?? result.current_title}</p>
                  <p className="text-xs text-[#737373]">{result.location}</p>
                  <p className="text-sm font-semibold text-[#0F0F0F]">{FIT_LABEL[result.fit_band]} · {formatScore(result.score)}</p>
                  <FreshnessLine freshness={result.freshness} refreshedAt={result.refreshed_at} sources={result.sources} needsReview={result.needs_review} />
                </div>
              </div>
            </SheetHeader>

            <div className="space-y-6 px-4 pb-8">
              {result.summary && <p className="text-sm text-[#3D3D3D]">{result.summary}</p>}

              <ScoreExplanation breakdown={result.score_breakdown} />

              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Contact</h3>
                <RevealButton key={result.prospect_id} prospectId={result.prospect_id} revealed={result.contact_revealed} maskedEmail={result.email_masked} maskedPhone={result.phone_masked} />
              </section>

              {outreach && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Outreach</h3>
                  <p className="text-sm text-[#3D3D3D]">{outreachLabel(outreach)}</p>
                  {canStop(outreach) && onStopOutreach && (
                    <button
                      type="button" disabled={stoppingOutreach} onClick={() => onStopOutreach(outreach.enrollment_id)}
                      className="rounded-md border border-[#E5E3DF] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                    >
                      {stoppingOutreach ? "Stopping…" : "Stop outreach"}
                    </button>
                  )}
                  {stopOutreachError && <p role="alert" className="text-sm text-red-600">{stopOutreachError}</p>}
                </section>
              )}

              {result.tenure.role_count > 0 && (
              <section className="grid grid-cols-3 gap-3 rounded-xl bg-[#FAFAF8] p-4 text-center">
                {[
                  ["Overall", result.tenure.total_months],
                  ["Average per company", result.tenure.avg_months],
                  ["Current role", result.tenure.current_months],
                ].map(([label, months]) => (
                  <div key={label as string}>
                    <p className="text-lg font-semibold tabular-nums">{formatMonths(months as number)}</p>
                    <p className="text-xs text-[#737373]">{label}</p>
                  </div>
                ))}
                <p className="col-span-3 text-xs text-[#737373]">Estimate: {SWITCH_LABEL[result.switch_likelihood]}</p>
              </section>
              )}

              <section className="space-y-3">
                <h3 className="text-sm font-semibold">Must-have skills</h3>
                {mustHaves.map((skill) => {
                  const v = result.skill_verdicts[skill];
                  return (
                    <div key={skill} className="flex gap-3">
                      <span className="mt-0.5">
                        {v?.verdict === "yes" ? <Check size={16} className="text-green-600" /> : v?.verdict === "no" ? <X size={16} className="text-red-500" /> : <Minus size={16} className="text-[#C9C6C0]" />}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{skill}</p>
                        <p className="text-xs text-[#737373]">{v?.evidence || "No evidence in the profile"}</p>
                      </div>
                    </div>
                  );
                })}
              </section>

              {result.work_history.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">Work history</h3>
                  <ol className="space-y-3 border-l border-[#E5E3DF] pl-4">
                    {result.work_history.map((role, i) => (
                      <li key={i}>
                        <p className="text-sm font-medium">{role.title}</p>
                        <p className="text-xs text-[#5C5C5C]">{role.company}</p>
                        <p className="text-xs text-[#A3A3A3]">{dateRange(role.start_date, role.end_date, role.current)}</p>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {result.skills.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Listed skills</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {result.skills.slice(0, 30).map((s) => (
                      <span key={s} className="rounded-full bg-[#F3F1ED] px-2 py-0.5 text-xs">{s}</span>
                    ))}
                  </div>
                </section>
              )}

              <p className="text-xs text-[#A3A3A3]">Source: {result.sources.map(sourceLabel).join(" + ")}</p>

              {onForget && (
                <section className="space-y-2 border-t border-[#EEECE8] pt-4">
                  {!confirmForget ? (
                    <button type="button" onClick={() => setConfirmForget(true)} className="text-sm text-red-600 underline">
                      Remove and forget this person
                    </button>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                      <p>This removes {result.full_name ?? "this person"} from every pool and search, and they will not be sourced again. This cannot be undone.</p>
                      <div className="flex gap-2">
                        <button type="button" disabled={forgetting} onClick={() => onForget(result.prospect_id)} className="rounded-md bg-red-600 px-3 py-1.5 text-white disabled:opacity-50">
                          {forgetting ? "Removing…" : "Yes, remove and forget"}
                        </button>
                        <button type="button" onClick={() => setConfirmForget(false)} className="rounded-md border border-red-200 bg-white px-3 py-1.5">Cancel</button>
                      </div>
                    </div>
                  )}
                  {forgetError && <p role="alert" className="text-sm text-red-600">{forgetError}</p>}
                </section>
              )}

              {showRaw && result.raw_records && (
                <section className="space-y-2">
                  <button type="button" onClick={() => setRawOpen((o) => !o)} className="text-xs underline text-[#5C5C5C]">
                    {rawOpen ? "Hide raw data" : "View raw data"}
                  </button>
                  {rawOpen && (
                    <div className="grid gap-3">
                      {Object.entries(result.raw_records).map(([provider, raw]) => (
                        <div key={provider}>
                          <p className="text-xs font-semibold">{sourceLabel(provider)}</p>
                          <pre className="max-h-80 overflow-auto rounded-lg bg-[#0F0F0F] p-3 text-[11px] text-[#E5E5E5]">{JSON.stringify(raw, null, 2)}</pre>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
