import ResumeTab from "@/modules/screening/components/shared/ResumeTab";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useParams } from "@tanstack/react-router";
import { Eye, ExternalLink, Download, Loader2, } from "lucide-react";
import { downloadScorecard } from "@/lib/api";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCandidateScreeningDetail } from "@/controllers/screening/getCandidateScreeningDetail";
import { CandidateVoicePanel } from "@/components/screening/voice/CandidateVoicePanel";
import { ShareReportDialog } from "@/components/screening/ShareReportDialog";
import { useScreening } from "@/controllers/screening/getScreening";
import { formatDate } from "@/lib/utils";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useScreeningDetailsNavigation } from "@/modules/screening/hooks/shared/useScreeningDetailNavigation";
import { useAccount } from "@/hooks/useAccount";
import { InterviewScorecardPanel } from "@/components/screening/interview/InterviewScorecardPanel";
import NotesTab from "@/modules/screening/components/shared/NotesTab";
import ProfileTab from "@/modules/screening/components/shared/profileTab";
import type { RankedCandidate } from "@/modules/screening/types/screening.type";
import CandidateActivityTimeline from "@/modules/screening/components/shared/CandidateActivityTimeline";
import { useAutoReadCandidateActivity } from "@/modules/screening/hooks/screening/queries/activity.query";

export const ANALYSIS_SHEET_WIDTH = 600;

type AnalysisSheetProps = {
  resume_id: string;
  candidate: Pick<
    RankedCandidate,
    "candidate_name" | "filename" | "has_unread_activity" | "unread_activity_count" | "latest_activity_category"
  >;
};

type BreakdownItem = {
  criterion: string;
  score: number;
  confidence: "high" | "medium" | "low";
  evidence: string[];
  explanation: string;
};

function getTierLabel(score: number) {
  if (score >= 75) return { label: "Strong Match", color: "text-green-700", bg: "bg-green-50", border: "border-green-200", dot: "#22C55E" };
  if (score >= 55) return { label: "Potential", color: "text-yellow-700", bg: "bg-yellow-50", border: "border-yellow-200", dot: "#EAB308" };
  if (score >= 35) return { label: "Risky", color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200", dot: "#F97316" };
  return { label: "Poor Fit", color: "text-red-700", bg: "bg-red-50", border: "border-red-200", dot: "#EF4444" };
}

function criterionBarColor(score: number) {
  if (score >= 7) return "#22C55E";
  if (score >= 4) return "#EAB308";
  return "#EF4444";
}


type TabValue = "resume" | "profile" | "scorecard" | "voice" | "round" | "activity" | "note";

type Tab = {
  title: string;
  value: TabValue;
}

const tabs: Tab[] = [
  { title: "Resume", value: "resume" },
  { title: "Profile", value: "profile" },
  { title: "Screening", value: "scorecard" },
  // "Interview" is the VOICE screen; "Interview Round" is the browser round
  // that comes after it. Two separate scorers, two separate scorecards, so
  // they get two tabs rather than one tab that silently changes meaning.
  { title: "Phone", value: "voice" },
  { title: "First Round", value: "round" },
  { title: "Activity", value: "activity" },
  { title: "Notes", value: "note" },
]

function defaultAnalysisTabForActivity(category: string | null): TabValue {
  switch (category) {
    case "VOICE_CALL":
      return "voice";
    case "INTERVIEW":
      return "round";
    case "APPLICATION":
    case "PARSING":
      return "profile";
    case "SCORING":
    default:
      return "scorecard";
  }
}


const AnalysisSheet = ({ resume_id, candidate }: AnalysisSheetProps) => {


  const { id: screening_id } = useParams({ strict: false }) as { id: string };
  const { canWrite } = useAccount();
  const { search, navigate, setScreenId, setAnalysisTab } = useScreeningDetailsNavigation();

  const tab = search.analysisTab ?? "scorecard";
  const open = search.screenId === resume_id;
  const needsFullResult = tab === "resume" || tab === "profile" || tab === "scorecard";
  const analytics = useAnalytics();
  const trackedOpen = useRef(false);   

  useAutoReadCandidateActivity({
    screeningId: screening_id,
    resumeId: resume_id,
    open,
    hasUnreadActivity: candidate.has_unread_activity,
  });

 

  const handleOpenChange = (next: boolean) => {
    if (next) {
      navigate({
        search: (prev) => ({
          ...prev,
          screenId: resume_id,
          analysisTab: defaultAnalysisTabForActivity(candidate.latest_activity_category),
        }),
        replace: true,
      });
      if (!trackedOpen.current) {
        analytics.track(AnalyticsEvent.CANDIDATE_ANALYSIS_OPENED, {
          screeningId: screening_id,
          resumeId: resume_id,
        });
        trackedOpen.current = true;
      }
    } else {
      setScreenId(null);
      trackedOpen.current = false;
    }
  };

  const {
    data,
    isLoading,
    isError,
    error,
  } = useCandidateScreeningDetail(screening_id, resume_id, {
    enabled: open && needsFullResult,
  });


  const { data: screening } = useScreening(screening_id, {
    enabled: open && tab === "scorecard" && !!data,
  });

  const nonNegotiableSet = useMemo(() => {
    const set = new Set<string>();
    screening?.rubric?.categories?.forEach((cat) =>
      cat.subcategories?.forEach((sub) => {
        if (sub.is_non_negotiable) set.add(sub.name);
      }),
    );
    return set;
  }, [screening]);

  const categoryScores = useMemo(() => {
    const cats = screening?.rubric?.categories ?? [];
    const breakdown = data?.score?.breakdown ?? [];
    return cats.map((cat) => {
      let weighted = 0;
      let totalW = 0;
      for (const sub of cat.subcategories ?? []) {
        const match = breakdown.find(
          (b) => b.criterion.toLowerCase().trim() === sub.name.toLowerCase().trim(),
        );
        if (match) {
          weighted += match.score * sub.weight;
          totalW += sub.weight;
        }
      }
      return {
        name: cat.name,
        // weight: cat.weight,
        score: totalW > 0 ? weighted / totalW : null,
      };
    });
  }, [screening, data]);

  const resume = data;
  const score = data?.score ?? null;
  const initials = resume
    ? (resume.candidate_name ?? resume.original_filename).slice(0, 2).toUpperCase()
    : "—";
  const tier = score ? getTierLabel(score.overall_score) : null;

  const [downloading, setDownloading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const handleDownloadScorecard = async () => {
    if (!score?.id || downloading) return;
    setDownloading(true);
    try {
      const { blob, filename } = await downloadScorecard(score.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        filename ?? `${resume?.candidate_name ?? "scorecard"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      analytics.track(AnalyticsEvent.RESUME_DOWNLOADED, {
        screeningId: screening_id,
        resumeId: resume_id,
      });
      analytics.track(AnalyticsEvent.SCORECARD_DOWNLOADED, {
        screeningId: screening_id,
        resumeId: resume_id,
        scoreId: score.id,
      });
    } catch {
      /* ignored */
    } finally {
      setDownloading(false);
    }
  };



  return (
    <Sheet open={open} onOpenChange={handleOpenChange} modal={false}>
      <SheetTrigger asChild>
        <button
        title="View analysis"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenChange(!open);
          }}
          className={`relative inline-flex items-center justify-center ${open ? "invisible pointer-events-none" : ""}`}
          aria-label={candidate.unread_activity_count > 0 ? `View analysis, ${candidate.unread_activity_count} unread activities` : "View analysis"}
          aria-hidden={open}
        >
          <Eye className="text-[#A0A0A0] hover:text-[#C85A17]" size={16} />
          {candidate.has_unread_activity && candidate.unread_activity_count > 0 && (
            <span
              aria-hidden="true"
              className={candidate.unread_activity_count === 1
                ? "absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#C85A17] ring-2 ring-white"
                : "absolute -right-2 -top-2 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full border border-[#F1D2BB] bg-[#FFF4EB] px-0.5 text-[9px] font-semibold leading-none text-[#A74812] ring-1 ring-white"
              }
            >
              {candidate.unread_activity_count === 1
                ? null
                : candidate.unread_activity_count > 99 ? "99+" : candidate.unread_activity_count}
            </span>
          )}
        </button>
      </SheetTrigger>

      <SheetContent
        showOverlay={false}
        onClick={(e) => e.stopPropagation()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => e.preventDefault()}
        // Mobile: full-width overlay (the underlying SheetContent default is
        // w-3/4 — too narrow at 320–430 px to be useful). sm+: cap at 600 px.
        className="!w-full sm:!max-w-[600px] flex flex-col overflow-hidden p-0 !z-40"
      >
        <SheetHeader className="relative shrink-0 px-6 pt-6 border-b border-[#E8E5DF] pb-0">
          {canWrite && resume_id && (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              title="Email this candidate's resume and voice report as a PDF"
              className="absolute right-12 top-3 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-2.5 text-xs font-medium text-[#404040] transition-colors hover:bg-[#F5F3EE] hover:text-[#0F0F0F]"
            >
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor"
                   strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 9.5V2M7 2L4.5 4.5M7 2l2.5 2.5M2.5 8.5v2A1.5 1.5 0 004 12h6a1.5 1.5 0 001.5-1.5v-2" />
              </svg>
              Share
            </button>
          )}
          <SheetTitle className="text-sm font-semibold text-[#0F0F0F]">
            {/* Share sits in the drawer header, not inside the voice panel:
                the resume report exists for EVERY candidate, so a candidate
                who has not been called yet must still be shareable. */}
            <div className="mt-4 flex items-center gap-2">
              <div className="flex min-w-0 items-center justify-start gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {
                tabs.map((t: Tab) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setAnalysisTab(t.value)}
                    disabled={tab === t.value}
                    className={`relative shrink-0 whitespace-nowrap px-3 py-2 text-sm font-semibold transition-colors cursor-pointer
        ${tab === t.value
                        ? "text-[#2563EB] border-b-2 border-[#2563EB]"
                        : "text-[#0F0F0F] border-b-2 border-transparent hover:text-[#2563EB]"
                      }`}
                  >
                    {t.title}
                  </button>
                ))
              }
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>
        {resume_id && (
          <ShareReportDialog
            screeningId={screening_id}
            resumeId={resume_id}
            candidateName={resume?.candidate_name ?? candidate.candidate_name}
            open={shareOpen}
            onClose={() => setShareOpen(false)}
          />
        )}

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {/* Loading */}
          {isLoading && (
            <div className="flex items-center justify-center py-20">
              <div className="h-6 w-6 rounded-full border-2 border-[#0F0F0F] border-t-transparent animate-spin" />
            </div>
          )}


          {/* Keep the iframe mounted so switching tabs preserves the loaded document. */}
          <div className={tab === "resume" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          {!isLoading && (
            isError ? (
              <p role="alert" className="px-6 py-10 text-center text-sm text-red-700">Couldn't load the resume details. Close this sheet and try again.</p>
            ) : (
              <ResumeTab
                screeningId={screening_id}
                resumePath={resume?.pdf_url || resume?.profile?.resume_url}
                filename={resume?.pdf_filename || resume?.original_filename}
              />
            )
          )}
          </div>
          {/* Screening Tab */}
          {
            tab === "scorecard" && <div>
              {/* Error */}
              {!isLoading && isError && (
                <div className="px-6 py-10 text-center">
                  <p className="text-sm font-medium text-red-700">Failed to load analysis</p>
                  <p className="text-xs text-[#737373] mt-1">
                    {error instanceof Error ? error.message : "Something went wrong."}
                  </p>
                </div>
              )}

            {/* No score yet */}
            {!isLoading && !isError && resume && !score && (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-[#404040]">Not yet scored.</p>
                <p className="text-xs text-[#737373] mt-1">
                  This candidate hasn't been scored yet — check back once processing completes.
                </p>
              </div>
            )}



            {/* Content */}
            {!isLoading && !isError && resume && score && (
              <div className="px-6 py-2 space-y-5">

                {tier && score && (
                  <div className="mt-2 flex items-center gap-2">
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${tier.bg} ${tier.border} ${tier.color}`}
                    >
                      <div className="h-2 w-2 rounded-full" style={{ backgroundColor: tier.dot }} />
                      {Math.round(score.overall_score)} · {tier.label}
                      {score.rank != null && (
                        <span className="text-[#737373] font-normal ml-1">#{score.rank}</span>
                      )}
                    </div>
                  </div>
                )}


                {/* Candidate info */}
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-[#F0EDE8] border border-[#E8E5DF] flex items-center justify-center shrink-0">
                    <span className="text-base font-bold text-[#404040]">{initials}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-lg font-bold text-[#0F0F0F] leading-tight">
                      {resume.candidate_name ?? resume.original_filename}
                    </h1>
                    {resume.candidate_current_job && (
                      <p className="text-sm text-[#404040] mt-0.5">{resume.candidate_current_job}</p>
                    )}
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                      {resume.candidate_email && (
                        <a
                          href={`mailto:${resume.candidate_email}`}
                          className="text-xs text-[#737373] hover:text-[#0F0F0F]"
                        >
                          {resume.candidate_email}
                        </a>
                      )}
                      {resume.candidate_phone && (
                        <span className="text-xs text-[#737373]">{resume.candidate_phone}</span>
                      )}

                    </div>
                  </div>

                  {screening_id && resume_id && (
                    <div className="flex flex-row items-center gap-1">

                      {score?.id && (
                        <Tooltip>
                          <TooltipTrigger asChild className="shrink-0">
                            <button
                              type="button"
                              onClick={handleDownloadScorecard}
                              className="shrink-0 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[#E8E5DF] text-xs font-medium text-[#404040] hover:bg-[#F5F3EE] transition-colors"
                            >
                              {downloading ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" />
                                  Downloading
                                </>
                              ) : (
                                <>
                                  <Download size={12} />
                                  Download
                                </>
                              )}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">Download scorecard</p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                      <Tooltip>
                        <TooltipTrigger className="shrink-0">

                          <a
                            href={`/screenings/${screening_id}/${resume_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => analytics.track(AnalyticsEvent.ANALYSIS_EXPANDED, {
                              screeningId: screening_id,
                              resumeId: resume_id,
                            })}
                            className="shrink-0 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[#E8E5DF] text-xs font-medium text-[#404040] hover:bg-[#F5F3EE] transition-colors"

                          >
                            <ExternalLink size={12} />
                            Expand
                          </a>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">Open Expanded view</p>
                        </TooltipContent>
                      </Tooltip>

                    </div>
                  )}
                </div>

                {/* Summary */}
                {score.overall_summary && (
                  <div className="bg-[#F5F3EE] rounded-xl p-4">
                    <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide mb-2">
                      AI Summary
                    </p>
                    <p className="text-sm text-[#404040] leading-relaxed">{score.overall_summary}</p>
                  </div>
                )}

                {/* Category scores */}
                {categoryScores.some((c) => c.score !== null) && (
                  <div>
                    <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide mb-2.5">
                      Category Scores
                    </p>

                    <div className="grid grid-cols-3 gap-2">
                      {categoryScores.map((cat) => (
                        <div
                          key={cat.name}
                          className="rounded-xl border border-[#E8E5DF] bg-white px-3 py-3 flex flex-col items-center text-center"
                        >
                          <p className="text-[10px] font-semibold text-[#737373] uppercase tracking-wide leading-tight">
                            {cat.name}
                          </p>
                          <p className="text-[10px] text-[#BDB8AE] mt-0.5">(out of 10)</p>
                          {/* <p className="text-[10px] text-[#A0A0A0]">{cat.weight}%</p> */}
                          {cat.score !== null ? (
                            <>
                              <span className="text-base font-bold text-[#0F0F0F] mt-2 leading-none">
                                {cat.score?.toFixed(1)}
                              </span>
                              <div className="w-14 h-1.5 bg-[#E8E5DF] rounded-full overflow-hidden mt-1.5">
                                <div
                                  className="h-full rounded-full bg-[#C85A17]"
                                  style={{ width: `${cat.score * 10}%` }}
                                />
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-[#D4D4D4] mt-2">--</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strengths + Missing */}
                {((score.strengths?.length ?? 0) > 0 || (score.missing_elements?.length ?? 0) > 0) && (
                  <div className="grid grid-cols-2 gap-3">
                    {(score.strengths?.length ?? 0) > 0 && (
                      <div className="bg-green-50 border border-green-100 rounded-xl p-4">
                        <p className="text-xs font-semibold text-green-800 uppercase tracking-wide mb-2.5">
                          Strengths
                        </p>
                        <ul className="space-y-1.5">
                          {score.strengths!.map((s, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-green-900">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-green-500 shrink-0" />
                              {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {(score.missing_elements?.length ?? 0) > 0 && (
                      <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                        <p className="text-xs font-semibold text-red-700 uppercase tracking-wide mb-2.5">
                          Missing
                        </p>
                        <ul className="space-y-1.5">
                          {score.missing_elements!.map((s, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-red-900">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />
                              {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Criteria breakdown */}
                <div>
                  <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide mb-3">
                    Criteria Breakdown
                  </p>
                  <div className="space-y-2">
                    {[...score.breakdown]
                      .sort((a, b) => {
                        const aNn = nonNegotiableSet.has(a.criterion) ? 1 : 0;
                        const bNn = nonNegotiableSet.has(b.criterion) ? 1 : 0;
                        return bNn - aNn;
                      })
                      .map((cs, i) => (
                        <CriterionCard
                          key={i}
                          cs={cs as BreakdownItem}
                          isNonNegotiable={nonNegotiableSet.has(cs.criterion)}
                        />
                      ))}
                  </div>
                </div>

                <p className="text-xs text-[#A0A0A0] pb-2">
                  Scored {formatDate(score.created_at)}
                </p>
              </div>
            )}
            </div>
          }
          {
            tab === "profile" && resume && (<div>
              {!resume.profile
                ?
                <div className="px-6 py-10 text-center">
                  Profile not available. Please Contact Support for more information.
                </div>
                :
                <ProfileTab candidate={resume.profile} />
              }
            </div>)
          }

          {/* Interview Tab — call / schedule / transcript + scorecard for this candidate */}
          {
            tab === "voice" && (
              <div className="px-6 py-2 space-y-5">
                {screening_id && resume_id ? (
                  <CandidateVoicePanel
                    screeningId={screening_id}
                    resumeId={resume_id}
                    candidateName={candidate.candidate_name ?? candidate.filename}
                  />
                ) : (
                  <div className="py-10 text-center text-sm text-[#737373]">
                    The interview round is not available for this candidate.
                  </div>
                )}
              </div>
            )
          }
          {/* Interview Round: the browser round's scorecard for this candidate */}
          {
            tab === "round" && (
              <div className="px-6 py-2 space-y-5">
                {screening_id && resume_id ? (
                  <InterviewScorecardPanel screeningId={screening_id} resumeId={resume_id} />
                ) : (
                  <div className="py-10 text-center text-sm text-[#737373]">
                    The interview round is not available for this candidate.
                  </div>
                )}
              </div>
            )
          }
          {/* Notes */}
          {
            tab === "activity" && (
              <CandidateActivityTimeline
                screeningId={screening_id}
                resumeId={resume_id}
                enabled={open}
              />
            )
          }
          {
            tab === "note" && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-2">
                <NotesTab screeningId={screening_id} resumeId={resume_id}/>
              </div>
            )
          }




        </div>
      </SheetContent>
    </Sheet>
  );
};

export default AnalysisSheet;

function CriterionCard({
  cs,
  isNonNegotiable = false,
}: {
  cs: BreakdownItem;
  isNonNegotiable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const pct = cs.score * 10;
  const barColor = criterionBarColor(cs.score);
  const failed = isNonNegotiable && cs.score < 4;

  const borderClass = failed
    ? "border-red-400 bg-red-50"
    : isNonNegotiable
      ? "border-amber-300 bg-amber-50/30"
      : "border-[#E8E5DF] bg-white";

  return (
    <div className={`border rounded-xl overflow-hidden ${borderClass}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-black/5 transition-colors"
      >
        <div className="shrink-0 w-14">
          <span className="text-sm font-bold text-[#0F0F0F]">
            {cs.score}
            <span className="text-xs text-[#A0A0A0] font-normal">/10</span>
          </span>
          <div className="w-14 h-1.5 bg-[#E8E5DF] rounded-full overflow-hidden mt-1">
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, backgroundColor: barColor }}
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-[#0F0F0F] truncate">{cs.criterion}</span>
            {isNonNegotiable && (
              <span
                className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded font-semibold ${failed ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                  }`}
              >
                <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
                  <path d="M6 1L1 10h10L6 1z" />
                  <rect x="5.5" y="5" width="1" height="3" fill="white" rx="0.5" />
                  <circle cx="6" cy="9" r="0.6" fill="white" />
                </svg>
                Must Have{failed ? " · FAILED" : ""}
              </span>
            )}
          </div>
          {!open && cs.explanation && (
            <p className="text-xs text-[#737373] truncate mt-0.5">{cs.explanation}</p>
          )}
        </div>

        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={`shrink-0 text-[#A0A0A0] transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M3 5l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-[#E8E5DF] pt-3 space-y-3">
          {cs.explanation && (
            <p className="text-xs text-[#404040] leading-relaxed">{cs.explanation}</p>
          )}
          {cs.evidence.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#737373] uppercase tracking-wide">
                Evidence
              </p>
              {cs.evidence.map((q, j) => (
                <blockquote
                  key={j}
                  className="border-l-2 border-[#C85A17] pl-3 text-xs text-[#404040] italic leading-relaxed"
                >
                  &ldquo;{q}&rdquo;
                </blockquote>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
