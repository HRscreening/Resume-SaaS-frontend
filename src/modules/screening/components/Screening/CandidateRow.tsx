import { useCallback } from "react";
import type { HiringStage, MatchTierId, RangeFilter, RubricCategory, StagesMap } from "@/types";
import { InterviewInviteCell } from "@/modules/screening/components/interview/InterviewInviteCell";
import type { InterviewRoundSummary, RankedCandidate, ScreeningActionStatus } from "@/modules/screening/types/screening.type";
import { getTier } from "@/lib/tier";
import ProcessingOverlay from "@/modules/screening/components/shared/RowProcessingOverlay"
import AnalysisSheet from "@/modules/screening/components/Screening/AnalysisSheet";
import { StageSelect } from "@/components/screening/StageSelect";
import { MenuButton, type Option } from "@/modules/screening/components/shared/MenuButton";
import ScoreProgressBar from "@/modules/screening/components/shared/ProgressBars/ScoreProgressBar";
import { generateCategoryProgressBarsInput } from "@/modules/screening/utils/Screeening.utils";
import AddNote from "@/modules/screening/components/Dialogs/AddNoteDialog"
import { CheckCircle2, PhoneOutgoing, XCircle } from "lucide-react"

interface CandidateRowProps {
    MenuOptions: Option[];
    processingStatus: ScreeningActionStatus;
    screening_id: string;
    interviewRound: InterviewRoundSummary;
    candidate: RankedCandidate;
    compact: boolean;
    stage: HiringStage;
    stages: StagesMap;
    onStageChange: (s: HiringStage) => void;
    onManageStages?: () => void;
    disableStageChange?: boolean;
    selectable: boolean;
    selected: boolean;
    onToggle?: (id: string, e: React.MouseEvent | React.ChangeEvent) => void;
    index: number;
    isOpen: boolean;
    setScreenId: (id: string | null) => void;
    onViwAllNotes: (resumeId: string) => void;
    onVoiceIconClick: (resumeId: string) => void;
    onInterviewIconClick: (resumeId: string) => void;
}

export function CandidateRow({
    screening_id,
    interviewRound,
    MenuOptions,
    processingStatus,
    candidate, compact, stage, stages, onStageChange, onManageStages, disableStageChange = false,
    selectable, selected, onToggle,
    index, isOpen, setScreenId, onViwAllNotes, onVoiceIconClick, onInterviewIconClick
}: CandidateRowProps) {


    const { action, isProcessing } = processingStatus;

    //! Once backend sends the data in a more structured way, we can remove this function and use the structured data directly.
    const formatName = (name: string) =>
        name
            .toLowerCase()
            .replace(/\b\w/g, (char) => char.toUpperCase());

    // Sticky-left cells need an explicit background so the scrolled-under
    // content doesn't bleed through. That background paints over the <tr>'s
    // hover color, which is why the Candidate cell looked dead on hover.
    // Use `group` on the row + `group-hover` on the sticky cell so they stay
    // in sync with the rest of the row.
    const stickyBg = selected ? "bg-[#FBF1E7] group-hover:bg-[#F8E9D9]" : isOpen ? "bg-[#FBF1E7]" : "bg-white group-hover:bg-[#FAFAF8]";
    const rowBg = selected ? "bg-[#FBF1E7] hover:bg-[#F8E9D9]" : isOpen ? "bg-[#FBF1E7]" : "hover:bg-[#FAFAF8]";

    function handleRowClick() {
        if (isProcessing) return;
        setScreenId(candidate.application_id);
    }



    const tier = candidate.overall_score == null ? { label: 'Unavailable', dot: '#A3A3A3' } : getTier(candidate.overall_score);

    const progressBarsInput = generateCategoryProgressBarsInput(candidate.category_scores);

    const totalColumns =
        1 /* checkbox */ +
        1 /* candidate */ +
        1 /* current role */ +
        1 /* experience */ +
        1 /* score */ +
        (!compact ? 5 : 0); /* education + skills + actions */

    return (
        <tr
            data-guide="screening_candidate_row"
            onClick={handleRowClick}
            className={`group cursor-pointer transition-colors ${rowBg} ${selected ? "shadow-[inset_2px_0_0_0_#C85A17]" : ""}`}
        >

            <ProcessingOverlay colSpan={totalColumns} action={action} isProcessing={isProcessing}  >

                <td className={`w-20 px-3 py-3 align-middle ${stickyBg}`} onClick={(e) => e.stopPropagation()}>
                    <input
                        type="checkbox"
                        aria-label={`Select ${candidate.candidate_name ?? candidate.filename}`}
                        checked={selected}
                        onChange={(e) => onToggle?.(candidate.application_id, e)}
                        onClick={(e) => {
                            // Forward shift/ctrl modifiers to the toggle handler via the click event.
                            if ((e as React.MouseEvent).shiftKey || (e as React.MouseEvent).ctrlKey || (e as React.MouseEvent).metaKey) {
                                e.preventDefault();
                                onToggle?.(candidate.application_id, e as React.MouseEvent);
                            }
                        }}
                        className={`h-3.5 w-3.5 cursor-pointer accent-[#060505]`}
                    />
                </td>

                {/* Candidate cell — sticky to the left so name stays visible during any
          horizontal scroll. Rank now lives inside the avatar circle instead
          of as a separate badge over name initials. */}
                <td className={`pl-3 pr-2 py-3 align-middle sticky left-0 z-1 transition-colors ${stickyBg}`}>
                    <div className="flex gap-2 items-center min-w-0">
                        <div className="relative h-8 w-8 rounded-full bg-[#FBF1E7] flex items-center justify-center shrink-0" title={`Rank ${candidate.rank}`}>
                            <span className="text-[12px] font-bold text-[#C85A17] leading-none">
                                {index + 1}
                            </span>
                            {candidate.has_unread_activity && candidate.unread_activity_count > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="absolute -left-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#1D4ED8] ring-2 ring-white"
                                />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="min-w-0 truncate text-sm font-semibold text-[#0F0F0F]">
                                {formatName(candidate.candidate_name ?? candidate.filename ?? 'Unnamed candidate')}
                            </p>
                            <div className="flex gap-1">
                                <p className="text-[11px] text-[#737373] truncate" title={candidate.candidate_current_job ?? undefined}>
                                    {candidate.candidate_current_job ?? <span className="text-[#D4D4D4]">—</span>},
                                </p>
                                {
                                    candidate.candidate_current_company && (
                                        <p className="text-[11px] text-[#737373] truncate" title={candidate.candidate_current_company}> {candidate.candidate_current_company}
                                        </p>)

                                }
                            </div>
                        </div>
                    </div>
                </td>
            
                {/* )} */}
                {/* {!compact && ( */}
                <td className="px-2 py-3 align-middle text-center">
                    <span className="text-sm font-medium text-[#0F0F0F]">
                        {candidate.experience_years?.toFixed(1) ?? "—"}
                    </span>
                </td>
                {/* )} */}
                <td
                    data-guide="screening_candidate_score"
                    className="px-2 py-3 text-center align-middle"
                >
                    {candidate.overall_score == null ? '—' : <ScoreProgressBar items={progressBarsInput} overall_score={candidate.overall_score} />}
                </td>
                {/* {!compact && ( */}
                <td className="px-2 py-3 text-center align-middle">
                    <VoiceCell candidate={candidate} onVoiceIconClick={onVoiceIconClick} />
                </td>
                {/* )} */}

                {/* The interview round comes after the voice screen, so the
                    invite sits beside the voice result and only lights up
                    once that result exists. */}
                <td className="px-2 py-3 text-center align-middle" onClick={(e) => e.stopPropagation()}>
                    <InterviewInviteCell
                        candidate={candidate}
                        screeningId={screening_id}
                        round={interviewRound}
                        canWrite={!disableStageChange}
                        onOpen={() => onInterviewIconClick(candidate.application_id)}
                    />
                </td>

                <td
                    className="px-2 py-3 align-middle"
                    onClick={(e) => e.stopPropagation()}
                >
                    <StageSelect value={stage} stages={stages} onChange={onStageChange} onManage={onManageStages} disabled={disableStageChange} />
                </td>
                <td className="px-2 py-3 align-middle">
                    <div className="flex flex-col items-start gap-1">
                        <span
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F0F0F] whitespace-nowrap"
                            title={tier.label}
                        >
                            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: tier.dot }} />
                            <span className="truncate">{tier.label}</span>
                        </span>
                        {typeof candidate.must_have_passed === "boolean" && (
                            <span
                                aria-label={`Must-have criteria ${candidate.must_have_passed ? "passed" : "failed"}`}
                                title={`Must-have criteria ${candidate.must_have_passed ? "passed" : "failed"}`}
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold ${candidate.must_have_passed ? "text-green-700" : "text-red-700"}`}
                            >
                                {candidate.must_have_passed
                                    ? <CheckCircle2 size={12} aria-hidden="true" />
                                    : <XCircle size={12} aria-hidden="true" />}
                                Must Have {candidate.must_have_passed ? "Passed" : "Failed"}
                            </span>
                        )}
                    </div>
                </td>
                {!compact && (
                    <td className="gap-1 py-3 text-center flex justify-start align-middle" onClick={(e) => e.stopPropagation()}>
                        <AnalysisSheet resume_id={candidate.resume_id ?? ''} candidate={candidate} />
                        <AddNote resumeId={candidate.application_id} screeningId={screening_id} onViwAllNotes={onViwAllNotes} />
                        <MenuButton key={candidate.resume_id} options={MenuOptions} data={candidate} />

                    </td>
                )}
                {compact && isOpen && (
                    <td className="hidden" onClick={(e) => e.stopPropagation()}>
                        <AnalysisSheet resume_id={candidate.resume_id ?? ''} candidate={candidate} />
                    </td>
                )}
            </ProcessingOverlay>

        </tr>
    );
}

export function SkeletonRow({
    compact, selectable,
}: {
    categories?: RubricCategory[];
    compact: boolean;
    selectable: boolean;
}) {
    return (
        <tr className="animate-pulse">
            {selectable && (
                <td className="px-3 py-3 align-middle bg-white">
                    <div className="h-4 w-4 rounded bg-[#E8E5DF]" />
                </td>
            )}
            <td className="pl-3 pr-2 py-3 align-middle sticky left-0 z-1 bg-white">
                <div className="flex gap-2 items-center">
                    <div className="h-8 w-8 rounded-full bg-[#E8E5DF] shrink-0" />
                    <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-32 rounded bg-[#E8E5DF]" />
                        <div className="h-2.5 w-24 rounded bg-[#F0EDE8]" />
                    </div>
                </div>
            </td>
            <td className="px-2 py-3 align-middle">
                <div className="h-3 w-20 rounded bg-[#E8E5DF]" />
            </td>
            <td className="px-2 py-3 align-middle text-center">
                <div className="h-3 w-8 rounded bg-[#E8E5DF] mx-auto" />
            </td>
            <td className="px-2 py-3 align-middle text-center">
                <div className="flex flex-col items-center gap-1.5">
                    <div className="h-3.5 w-6 rounded bg-[#E8E5DF]" />
                    <div className="h-1 w-10 rounded-full bg-[#F0EDE8]" />
                </div>
            </td>
            <td className="px-2 py-3 align-middle text-center">
                <div className="h-3 w-10 rounded bg-[#E8E5DF] mx-auto" />
            </td>
            <td className="px-2 py-3 align-middle">
                <div className="h-7 w-20 rounded-full bg-[#F0EDE8]" />
            </td>
            <td className="px-2 py-3 align-middle">
                <div className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full bg-[#E8E5DF]" />
                    <div className="h-3 w-12 rounded bg-[#E8E5DF]" />
                </div>
            </td>
            {!compact && (
                <td className="px-2 py-3 align-middle">
                    <div className="h-5 w-5 rounded bg-[#F0EDE8] mx-auto" />
                </td>
            )}
        </tr>
    );
}


/**
 * Voice-round outcome for one candidate, at a glance.
 *
 * The score alone would mislead: a call still ringing, one that never
 * connected, and one that produced a real interview are three different states
 * and only the last has a number worth reading. So the cell shows the STATE
 * first and the score only once there is one.
 */
function VoiceCell({ candidate, onVoiceIconClick }: { candidate: RankedCandidate, onVoiceIconClick: (resumeId: string) => void; }) {
    const status = candidate.voice.status;
    const score = candidate.voice.score;
    const rec = candidate.voice.recommendation;

    function handleVoiceIconClick(e: React.MouseEvent) {
        e.stopPropagation();
        onVoiceIconClick(candidate.application_id);
    }

    if (!status) {
        return <div className="flex flex-row justify-center" title="Call Now">
            <PhoneOutgoing size={16}
                className="hover:text-[#C85A17]"
                onClick={handleVoiceIconClick}
            /></div>;
    }

    const quitMidway = status === "quit_midway";
    if (status !== "ready" && !(quitMidway && score != null)) {
        const label: Record<string, string> = {
            queued: "Queued",
            calling: "Calling",
            in_interview: "In call",
            processing: "Scoring",
            unreachable: "No answer",
            quit_midway: "Quit midway",
        };
        const pending = status === "calling" || status === "in_interview" || status === "processing";
        return (
            <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${status === "unreachable" ? "text-amber-700" : "text-[#737373]"
                    }`}
            >
                {pending && (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#C85A17]" aria-hidden="true" />
                )}
                {label[status] ?? status}
            </span>
        );
    }

    const tone =
        rec === "advance" ? "text-green-700" : rec === "reject" ? "text-red-600" : "text-[#0F0F0F]";
    return (
        <div className="flex flex-col justify-center items-center gap-0.5" title={[quitMidway ? "Quit midway, scored on answered questions" : null, rec ? `Recommendation: ${rec}` : null].filter(Boolean).join(". ") || undefined}>
            <span className={`text-sm font-bold leading-none ${tone}`}>
                {score == null ? <PhoneOutgoing size={16}
                    className="hover:text-[#C85A17]" onClick={handleVoiceIconClick} /> : Math.round(score)}
            </span>
        </div>
    );
}
