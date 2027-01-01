import { useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, ChevronDown, ExternalLink, Loader2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCandidateScreeningDetail } from "@/controllers/screening/getCandidateScreeningDetail";
import ResumeTab from "@/modules/screening/components/shared/ResumeTab";
import ProfileTab from "@/modules/screening/components/shared/profileTab";
import { CandidateVoicePanel } from "@/components/screening/voice/CandidateVoicePanel";
import { InterviewScorecardPanel } from "@/components/screening/interview/InterviewScorecardPanel";
import type { CandidateOverview, CandidateRepositoryResume } from "@/modules/candidateManagement/types/candidate.type";
import type { Score } from "@/types";

type CandidateView = "resume" | "profile" | "score" | "voice" | "interview";

const VIEWS: Array<{ value: CandidateView; label: string }> = [
  { value: "resume", label: "Resume" },
  { value: "profile", label: "Profile" },
  { value: "score", label: "Score" },
  { value: "voice", label: "Voice Score" },
  { value: "interview", label: "Interview Score" },
];

type CandidateAnalysisSheetProps = {
  candidate: CandidateOverview | null;
  isOpen: boolean;
  onClose: () => void;
};

function applicationKey(application: CandidateRepositoryResume) {
  return `${application.screening.id}:${application.resume_id}`;
}

export default function CandidateAnalysisSheet({ candidate, isOpen, onClose }: CandidateAnalysisSheetProps) {
  const [view, setView] = useState<CandidateView>("profile");
  const [selectedKey, setSelectedKey] = useState("");

  const applications = useMemo(() => candidate?.resumes ?? [], [candidate?.resumes]);
  const selectedApplication =
    applications.find((application) => applicationKey(application) === selectedKey) ?? applications[0] ?? null;

  useEffect(() => {
    setView("profile");
    setSelectedKey("");
  }, [candidate?.id]);

  useEffect(() => {
    if (applications.length === 0) return;
    if (!applications.some((application) => applicationKey(application) === selectedKey)) {
      setSelectedKey(applicationKey(applications[0]));
    }
  }, [applications, selectedKey]);

  const needsResumeDetail = view === "resume" || view === "profile" || view === "score";
  const resumeQuery = useCandidateScreeningDetail(
    selectedApplication?.screening.id ?? "",
    selectedApplication?.resume_id ?? "",
    { enabled: isOpen && !!selectedApplication && needsResumeDetail },
  );

  const resume = resumeQuery.data;
  const score = resume?.score ?? null;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()} modal={false}>
      <SheetContent
        showOverlay={false}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="!w-full sm:!max-w-[600px] flex flex-col overflow-hidden p-0 !z-40"
      >
        <SheetHeader className="shrink-0 border-b border-[#E8E5DF] bg-white px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3 pr-8">
            <div className="min-w-0 text-left">
              <SheetTitle className="truncate text-base font-semibold leading-5 text-[#0F0F0F]">
                {candidate?.candidate_name || "Candidate"}
              </SheetTitle>
              <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#737373]">
                <BriefcaseBusiness size={12} className="shrink-0" />
                {candidate?.candidate_current_job || "Current role not available"}
              </p>
            </div>
            {selectedApplication && (
              <Link
                to="/screenings/$id"
                params={{ id: selectedApplication.screening.id }}
                className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[11px] font-semibold text-[#C85A17] hover:text-[#9F4510] hover:underline"
              >
                <ExternalLink size={12} />
                Open screening
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
            <label className="space-y-1 text-left">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#737373]">Job</span>
              <div className="relative">
                <select
                  value={selectedApplication ? applicationKey(selectedApplication) : ""}
                  onChange={(event) => setSelectedKey(event.target.value)}
                  disabled={applications.length === 0}
                  className="h-9 w-full appearance-none rounded-lg border border-[#E2DED7] bg-[#FAFAF8] px-3 pr-9 text-sm font-medium text-[#0F0F0F] outline-none transition hover:bg-white focus:border-[#C85A17] focus:ring-2 focus:ring-[#C85A17]/15 disabled:bg-[#F5F3EE] disabled:text-[#A0A0A0]"
                >
                  {applications.length === 0 && <option value="">No jobs available</option>}
                  {applications.map((application) => (
                    <option key={applicationKey(application)} value={applicationKey(application)} className="bg-white text-[#0F0F0F]">
                      {application.screening.title || "Untitled job"}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#737373]" />
              </div>
            </label>

            <label className="space-y-1 text-left">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#737373]">Tab</span>
              <div className="relative">
                <select
                  value={view}
                  onChange={(event) => setView(event.target.value as CandidateView)}
                  className="h-9 w-full appearance-none rounded-lg border border-[#E2DED7] bg-[#FAFAF8] px-3 pr-9 text-sm font-medium text-[#0F0F0F] outline-none transition hover:bg-white focus:border-[#C85A17] focus:ring-2 focus:ring-[#C85A17]/15"
                >
                  {VIEWS.map((option) => (
                    <option key={option.value} value={option.value} className="bg-white text-[#0F0F0F]">{option.label}</option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#737373]" />
              </div>
            </label>
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!selectedApplication && (
            <Message>No resume applications are available for this candidate.</Message>
          )}

          {selectedApplication && needsResumeDetail && resumeQuery.isLoading && <Loading label="Loading candidate details…" />}

          {selectedApplication && needsResumeDetail && resumeQuery.isError && (
            <Message tone="error">Couldn’t load the selected job details.</Message>
          )}

          {selectedApplication && view === "resume" && !resumeQuery.isLoading && !resumeQuery.isError && (
            <div className="flex min-h-0 flex-1 flex-col">
              <ResumeTab
                screeningId={selectedApplication.screening.id}
                resumePath={resume?.pdf_url || resume?.profile?.resume_url || selectedApplication.resume_url || undefined}
                filename={resume?.pdf_filename || resume?.original_filename}
              />
            </div>
          )}

          {selectedApplication && view === "profile" && !resumeQuery.isLoading && !resumeQuery.isError && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              {resume?.profile ? (
                <ProfileTab candidate={resume.profile} screeningId={selectedApplication.screening.id} />
              ) : (
                <Message>Profile details are not available.</Message>
              )}
            </div>
          )}

          {selectedApplication && view === "score" && !resumeQuery.isLoading && !resumeQuery.isError && (
            score ? <ScreeningScore score={score} /> : <Message>This resume has not been scored yet.</Message>
          )}

          {selectedApplication && view === "voice" && (
            <div className="px-6 py-4">
              <CandidateVoicePanel
                screeningId={selectedApplication.screening.id}
                applicationId={selectedApplication.application_id ?? resume?.profile?.application_id}
                resumeId={selectedApplication.resume_id}
                candidateName={candidate?.candidate_name}
                readOnly
              />
            </div>
          )}

          {selectedApplication && view === "interview" && (
            <div className="px-6 py-4">
              <InterviewScorecardPanel
                screeningId={selectedApplication.screening.id}
                resumeId={selectedApplication.resume_id}
                candidateEmail={resume?.candidate_email}
                readOnly
              />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-[#737373]">
      <Loader2 size={18} className="animate-spin" /> {label}
    </div>
  );
}

function Message({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "error" }) {
  return (
    <div className={`px-6 py-12 text-center text-sm ${tone === "error" ? "text-red-700" : "text-[#737373]"}`}>
      {children}
    </div>
  );
}

function ScreeningScore({ score }: { score: Score }) {
  return (
    <div className="space-y-5 px-6 py-6">
      <div className="rounded-2xl border border-[#E8E5DF] bg-[#FAFAF8] p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#737373]">Overall screening score</p>
        <p className="mt-2 text-3xl font-bold text-[#0F0F0F]">{Math.round(score.overall_score)}<span className="text-sm font-normal text-[#737373]">/100</span></p>
        {score.overall_summary && <p className="mt-3 text-sm leading-6 text-[#404040]">{score.overall_summary}</p>}
      </div>

      {score.breakdown.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#737373]">Criteria breakdown</h3>
          {score.breakdown.map((item, index) => (
            <div key={`${item.criterion}-${index}`} className="rounded-xl border border-[#E8E5DF] bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#0F0F0F]">{item.criterion}</p>
                <span className="text-sm font-bold text-[#404040]">{item.score}/10</span>
              </div>
              {item.explanation && <p className="mt-2 text-xs leading-5 text-[#737373]">{item.explanation}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
