import { createPendingRescore } from "@/modules/screening/utils/pendingRescore";
import { useAuth } from "@/hooks/useAuth";
import { useState } from 'react'
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelectedCandidates } from "@/modules/screening/hooks/screening/custom/useSelectedCandidates"
import { ANALYSIS_SHEET_WIDTH } from "@/modules/screening/components/Screening/AnalysisSheet";
import {
  type LucideIcon,
  Download,
  Plus,
  Share2,
  PhoneCall,
  CalendarClock,
  RefreshCw,
  FileText,
  Archive,
  ArchiveRestore,
  Trash2,
  X,
  CirclePlay,
  ClipboardPenLine
} from 'lucide-react'
import LoadingSpinner from '@/modules/screening/components/shared/LoadingSpinner'
import { toast } from 'sonner'
import { useErrorToast } from "@/lib/useErrorToast";
import type { StagesMap } from "@/types";
import { ResumeSections } from "@/modules/screening/types/screening.type"
import { useMultiScoredResumeUtility, type MultiMutationOptions } from "@/modules/screening/hooks/screening/queries/screening.query"
import { archiveResumeMulti, deleteResumeMulti, undeleteResumeMulti, unarchiveResumeMulti, downloadSelectedResumes, callSelectedScreenings, exportSelectedScreenings, rescoreScreenings, changeScreeningsStage, shareScreenings } from "@/modules/screening/apis/screenings.api"
import { useScoringMutation } from "@/modules/screening/hooks/shared/useScoringMutation"
import { UtilityButton } from "@/modules/screening/components/shared/MultiSelectUtilityButton"
import { useCompactToolbar } from "@/modules/screening/hooks/shared/useCompactToolbar"
import MultiShareDialog from "@/modules/screening/components/shared/MultiShareDialog";
import { useNavigate } from "@tanstack/react-router"
import { useScreenLimits } from "@/modules/screening/hooks/shared/useScreenLimits"
import { screenBlock, screeningErrorMessage } from "@/modules/screening/utils/batchLimit"
import { useAccount } from "@/hooks/useAccount"
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import { useVoiceCandidates } from "@/hooks/useVoiceCandidates";
import { invalidateVoiceQueries } from "@/lib/voiceQueryKeys";
import { defaultScheduleValue, isFuture, toScheduledAt } from "@/lib/scheduleTime";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/Button";

import {
  getStageMeta,
  sortedStages,
  tintColor,
  shadeColor,
  type StageEntry,
} from "@/lib/stages";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"



function getIdsFromSet(set: Set<string>): string[] {
  return Array.from(set);
}

const NO_RESUME_SELECTED_MESSAGE = "Select at least one resume to use this action.";

interface CandidateMultiSelectToolBarProps {
  type: ResumeSections,
  candidates: import('../../types/screening.type').RankedCandidate[];
  totalMatchingCount: number;
  analysisOpen: boolean;
  startingRescore?: boolean;
  stages: StagesMap | undefined | null;
}

const CandidateMultiSelectToolBar = ({
  type,
  analysisOpen,
  startingRescore = false,
  stages,
  candidates,
  totalMatchingCount
}: CandidateMultiSelectToolBarProps) => {

  const navigate = useNavigate()
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { screening_id, selectedCandidates, clearSelection, showSelectedOnly, setShowSelectedOnly } = useSelectedCandidates()
  const { canWrite } = useAccount()
  const selectedResumeIds = () => {
    const ids = [...selectedCandidates].map(id => candidates.find(item => item.application_id === id)?.resume_id);
    if (ids.some(id => !id)) {
      const message = 'Load all selected applications with available resumes before using this action.';
      toast.error(message);
      throw new Error(message);
    }
    return [...new Set(ids as string[])];
  };
  const analytics = useAnalytics();

  const [isResumeDownloading, setIsResumeDownloading] = useState(false)

  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState<string | null>(null);


  function cancelMultiSelectMode() {
    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "cancel", selectedCount: totalSelected });
    clearSelection()
  }


  const totalSelected = selectedCandidates.size
  const screenLimits = useScreenLimits()
  const limitBlock = screenBlock(totalSelected, screenLimits)

  const multiArchiveMutation = useMultiScoredResumeUtility(archiveResumeMulti, TOAST_MESSAGES.ARCHIVE)
  const multiUnarchiveMutation = useMultiScoredResumeUtility(unarchiveResumeMulti, TOAST_MESSAGES.UNARCHIVE)
  const multiDeleteMutation = useMultiScoredResumeUtility(deleteResumeMulti, TOAST_MESSAGES.DELETE)
  const multiUndeleteMutation = useMultiScoredResumeUtility(undeleteResumeMulti, {
    successMessage: "Applications restored successfully",
    errorMessage: "Failed to restore applications",
  })
  const multiCallMutation = useMutation({
    mutationFn: callSelectedScreenings,
    onSuccess: (_, { screeningId, applicationIds }) => invalidateVoiceQueries(queryClient, screeningId, applicationIds),
  });
  const { data: voiceCandidates } = useVoiceCandidates(screening_id, canWrite && totalSelected > 0);
  const rowsById = new Map(candidates.map(row => [row.application_id, row]));
  const voiceRowsById = new Map(voiceCandidates?.map(row => [row.application_id, row]));
  const missingResumes = [...selectedCandidates].flatMap(applicationId => {
    const row = rowsById.get(applicationId);
    const voiceRow = voiceRowsById.get(applicationId);
    if (voiceRow?.reason_code === "no_linked_resume" || row?.resume_id === null) {
      return [{ application_id: applicationId, reason: voiceRow?.reason_code === "no_linked_resume" ? voiceRow.reason : "This application has no linked resume." }];
    }
    return [];
  });
  const blockedIds = new Set(missingResumes.map(row => row.application_id));
  const callableCount = totalSelected - blockedIds.size;
  const multiExportMutation = useMultiScoredResumeUtility(exportSelectedScreenings, { ...TOAST_MESSAGES.EXPORT, refresh: false })
  const multiRescoreMutation = useScoringMutation(TOAST_MESSAGES.RESCORE)
  const showError = useErrorToast()
  const multiChangeStageMutation = useMultiScoredResumeUtility(changeScreeningsStage, TOAST_MESSAGES.CHANGE_STAGE)
  const multiShareMutation = useMultiScoredResumeUtility(shareScreenings, TOAST_MESSAGES.SHARE)

  const closeToolBar = () => {
    clearSelection()
  }

  const RescoreOptions: RescoreOption[] = [
    {
      label: "Edit Rubric",
      onClick: () => {
        if (!canWrite || !user || !totalSelected || startingRescore) return;
        if (limitBlock) { toast.error(limitBlock.message); return; }
        try {
          const rescoreAction = createPendingRescore(screening_id, user.id, selectedResumeIds());
          navigate({
            to: "/screenings/$id/rubric",
            params: { id: screening_id },
            search: (prev) => ({ ...prev, tab: "Screening", rescoreAction }),
          });
        } catch {
          toast.error("Unable to preserve your selection. Please try again.");
        }
      },
      icon: ClipboardPenLine,
    },
    {
      label: "Continue",
      onClick: handleRescore,
      icon: CirclePlay,
    },
  ];



  async function handleExport() {

    if (!totalSelected) {
      toast.error("No candidates selected for export.");
      return;
    }

    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "export", selectedCount: totalSelected });
    try {
      // const { blob, filename } = await exportResults(id, queryState);
      const { blob, filename } = await multiExportMutation.mutateAsync({ screeningId: screening_id, resumeIds: selectedResumeIds() });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename ?? `${"results"}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // The mutation hook has already told the user why the export failed.
    }
  }

  async function handleResumeDownload() {

    if (!totalSelected) {
      toast.error("No candidates selected for download.");
      return;
    }

    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "download", selectedCount: totalSelected });
    setIsResumeDownloading(true);
    try {
      const { blob, filename } = await downloadSelectedResumes({
        screeningId: screening_id,
        resumeIds: selectedResumeIds(),
      });

      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = filename ?? "resumes.zip";

      document.body.appendChild(a);
      a.click();
      a.remove();

      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download resumes");
    }
    setIsResumeDownloading(false);
  }

  function applicationName(applicationId: string) {
    const row = rowsById.get(applicationId);
    return row?.candidate_name ?? voiceRowsById.get(applicationId)?.candidate_name ?? row?.filename ?? applicationId;
  }

  async function handleCall(schedule?: string) {
    if (!canWrite || !callableCount || multiCallMutation.isPending) return;
    if (callableCount > 100) {
      toast.error("Select up to 100 applications per call batch.");
      return;
    }
    if (schedule !== undefined && !isFuture(schedule)) {
      toast.error("Pick a time in the future.");
      return;
    }

    const applicationIds = [...selectedCandidates].filter(id => !blockedIds.has(id));
    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "call", selectedCount: totalSelected });
    try {
      const result = await multiCallMutation.mutateAsync({
        screeningId: screening_id,
        applicationIds,
        scheduledAt: schedule === undefined ? undefined : toScheduledAt(schedule),
      });
      const skipped = [...missingResumes, ...result.skipped];
      if (result.created.length) {
        toast.success(`${result.created.length} ${result.created.length === 1 ? "call" : "calls"} ${schedule ? "scheduled" : "queued"}`);
        closeToolBar();
      }
      if (skipped.length) {
        toast.warning(`${skipped.length} ${skipped.length === 1 ? "application" : "applications"} skipped`, {
          description: (
            <ul className="max-h-40 overflow-y-auto">
              {skipped.map(({ application_id, reason }, index) => (
                <li key={`${application_id}:${index}`}><strong>{applicationName(application_id)}</strong> · {reason}</li>
              ))}
            </ul>
          ),
        });
      } else if (!result.created.length) {
        toast.error("No calls were queued.");
      }
      setScheduleAt(null);
    } catch (error) {
      showError(error, screeningErrorMessage(error, "Failed to initiate calls"));
    }
  }

  async function handleShare(emails: string[], note?: string, oauthConnectionId?: string) {

    if (!totalSelected) {
      toast.error("No candidates selected for Sharing.");
      return;
    }

    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "share", selectedCount: totalSelected });

    try {

      const resumeIds = selectedResumeIds()

      if (resumeIds.length === 0) {
        toast.error("No candidates selected for Screening.");
        return;
      }

      await multiShareMutation.mutateAsync({ screeningId: screening_id, resumeIds: resumeIds, emails, note, oauthConnectionId }, { onSuccess: closeToolBar });
      setIsShareDialogOpen(false);
    }
    catch {
      toast.error("Failed to share resumes");
    }


  }



  async function handleRescore() {
    if (startingRescore || multiRescoreMutation.isPending) return;

    if (!totalSelected) {
      toast.error("No candidates selected for Screening.");
      return;
    }

    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "rescore", selectedCount: totalSelected });
    if (selectedCandidates.size === 0) {
      toast.error("No candidates selected for Screening.");
      return;
    }
    if (limitBlock) {
      analytics.track(AnalyticsEvent.SCREENING_BLOCKED, { screeningId: screening_id, operation: "rescore", selectedCount: totalSelected, reason: limitBlock.reason, allowed: limitBlock.allowed });
      toast.error(limitBlock.message);
      return;
    }

    try {
      const resume_ids = selectedResumeIds();
      const res = await multiRescoreMutation.mutateAsync({ screeningId: screening_id, resumeIds: resume_ids, isRescore: true });
      toast.success(res.message || "Candidates scoring batch started successfully.");
      closeToolBar()
    }
    catch (error) {
      const message = screeningErrorMessage(error, "Error Screening candidates. Please try again.");
      analytics.track(AnalyticsEvent.SCREENING_FAILED, { screeningId: screening_id, operation: "rescore", selectedCount: totalSelected, status: (error as { status?: number } | null)?.status ?? null, message });
      showError(error, message);
    }



  }





  const compact = useCompactToolbar(analysisOpen);

  return (
    <div
      className="w-full mt-3 sticky bottom-4 z-30 px-4"

    >
      <div
        className={`
    flex items-center gap-4
    rounded-2xl border border-[#E5E2DA] bg-white
    shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18)]
    ${compact ? "px-3 py-2 flex-wrap xl:flex-nowrap justify-between" : "px-5 py-3 flex-wrap justify-between"}
  `}
      >
        <div className="flex items-center gap-4 flex-wrap min-w-0">
          <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[#0F0F0F]" role="status">
            {totalSelected.toLocaleString()} selected <span className="font-normal text-[#737373]">of {totalMatchingCount.toLocaleString()}</span>
          </span>

          {limitBlock && (
            <span className="text-xs font-medium text-red-600 whitespace-nowrap" role="alert">
              {limitBlock.hint}
            </span>
          )}

          {!analysisOpen && (
            <>
              <div className="h-4 w-px bg-[#E5E2DA]" />

              <label
                className={`flex items-center gap-2 text-xs whitespace-nowrap ${totalSelected === 0
                  ? "opacity-50 cursor-not-allowed"
                  : "cursor-pointer"
                  } text-[#595959]`}
              >
                <input
                  type="checkbox"
                  checked={showSelectedOnly}
                  disabled={totalSelected === 0}
                  onChange={(e) => setShowSelectedOnly(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#C85A17]"
                />
                Show selected only
              </label>
            </>
          )}
        </div>

        <div className="flex max-w-full items-center gap-1.5 shrink-0 overflow-x-auto scrollbar-hide">

          {
            totalSelected > 0 &&
            <UtilityButton title="Cancel" onClick={cancelMultiSelectMode} variant="ghost" Icon={compact ? X : undefined} compact={compact} />
          }

          {canWrite && stages && Object.keys(stages).length > 0 &&
            <StageSelectButton
              onOptionClick={(newStage) => {
                analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "change_stage", selectedCount: totalSelected });
                multiChangeStageMutation.mutate({
                  screeningId: screening_id,
                  resumeIds: getIdsFromSet(selectedCandidates),
                  newStage
                },
                  { onSuccess: closeToolBar }
                )
              }}
              isLoading={multiChangeStageMutation.isPending}
              stages={stages}
              compact={compact}
              disabled={!totalSelected}

            />
          }


          {canWrite && (
            <RescoreButton options={RescoreOptions} isLoading={multiRescoreMutation.isPending || startingRescore} stages={stages ?? {}} compact={compact} disabled={!totalSelected || startingRescore} />
          )}


          <UtilityButton title="Export"
            onClick={handleExport}
            Icon={FileText} compact={compact} isLoading={multiExportMutation.isPending}
            disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />


          <UtilityButton title="Resume" onClick={handleResumeDownload} Icon={Download} compact={compact} isLoading={isResumeDownloading}
            disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />

          {/* Sharing emails candidate data out of the account, so it is a write
              action even though it changes no row. The server already refuses it
              for a read-only viewer; hiding it keeps the button from failing. */}
          {canWrite && (
            <UtilityButton title="Share" onClick={() => setIsShareDialogOpen(true)} Icon={Share2} compact={compact} isLoading={multiShareMutation.isPending}
              disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />
          )}


          {canWrite && (
            <>
              <UtilityButton title="AI Call" dataGuide="screening_ai_call" onClick={() => void handleCall()} Icon={PhoneCall} compact={compact} isLoading={multiCallMutation.isPending}
                disabled={!callableCount} disabledReason={missingResumes[0]?.reason ?? "Select at least one application to call."} />
              <UtilityButton title="Schedule calls" onClick={() => setScheduleAt(defaultScheduleValue())} Icon={CalendarClock} compact={compact}
                disabled={!callableCount || multiCallMutation.isPending} disabledReason={missingResumes[0]?.reason ?? "Select at least one application to call."} />
              <Dialog open={scheduleAt !== null} onOpenChange={open => { if (!open && !multiCallMutation.isPending) setScheduleAt(null); }}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Schedule calls</DialogTitle>
                    <DialogDescription>Choose a time for {callableCount} selected {callableCount === 1 ? "application" : "applications"}.</DialogDescription>
                  </DialogHeader>
                  <label className="grid gap-1">
                    Time ({Intl.DateTimeFormat().resolvedOptions().timeZone})
                    <input type="datetime-local" value={scheduleAt ?? ""} onChange={event => setScheduleAt(event.target.value)} className="rounded-md border px-2 py-1" />
                  </label>
                  <DialogFooter>
                    <Button disabled={!callableCount || !isFuture(scheduleAt ?? "") || multiCallMutation.isPending} onClick={() => void handleCall(scheduleAt ?? "")}>
                      {multiCallMutation.isPending ? "Scheduling…" : "Schedule"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}

          {canWrite && (type === "Active" || type === "Archived") && (
            <div className="h-5 w-px bg-[#E5E2DA] mx-1" />
          )}

          {canWrite && type === "Active" && (
            <UtilityButton title="Archive" onClick={() => {
              analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "archive", selectedCount: totalSelected });
              multiArchiveMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedCandidates) }, { onSuccess: closeToolBar });
            }} Icon={Archive} variant="danger" compact={compact} isLoading={multiArchiveMutation.isPending}
              disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />
          )}
          {canWrite && type === "Deleted" && (
            <UtilityButton title="Restore" onClick={() => {
              analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "undelete", selectedCount: totalSelected });
              multiUndeleteMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedCandidates) }, { onSuccess: closeToolBar });
            }} Icon={ArchiveRestore} compact={compact} isLoading={multiUndeleteMutation.isPending}
              disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />
          )}
          {canWrite && type === "Archived" && (
            <>
              <UtilityButton title="Unarchive" onClick={() => {
                analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "unarchive", selectedCount: totalSelected });
                multiUnarchiveMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedCandidates) }, { onSuccess: closeToolBar });
              }} Icon={ArchiveRestore} compact={compact} isLoading={multiUnarchiveMutation.isPending}
                disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />
              <UtilityButton title="Delete" onClick={() => {
                analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "delete", selectedCount: totalSelected });
                multiDeleteMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedCandidates) }, { onSuccess: closeToolBar });
              }} Icon={Trash2} variant="danger" compact={compact} isLoading={multiDeleteMutation.isPending}
                disabled={!totalSelected} disabledReason={NO_RESUME_SELECTED_MESSAGE} />
            </>
          )}

          {
            selectedCandidates.size > 0 && (
              <MultiShareDialog
                open={isShareDialogOpen}
                onClose={() => setIsShareDialogOpen(false)}
                onShare={handleShare}
                isPending={multiShareMutation.isPending}
              />
            )
          }

        </div>
      </div>
    </div>
  )
}

export default CandidateMultiSelectToolBar




interface StageSelectButtonProps {
  onOptionClick: (value: string) => void;
  isLoading?: boolean;
  className?: string;
  disabled?: boolean;
  stages: StagesMap;
  compact?: boolean;
}
function StageSelectButton({
  stages,
  onOptionClick,
  isLoading,
  className = "",
  disabled = false,
  compact = false,
}: StageSelectButtonProps) {

  const SortedStages = sortedStages(stages);

  const trigger = (
    <DropdownMenuTrigger
      aria-label="Stage"
      disabled={disabled || isLoading}
      className={`
        inline-flex shrink-0 items-center justify-center gap-1.5
        h-9 rounded-xl
        text-sm font-medium
        border border-[#0F0F0F] bg-[#0F0F0F] text-white
        hover:bg-[#262626]
        transition-colors cursor-pointer whitespace-nowrap
        ${compact ? "w-9 px-0" : "px-3.5"}
        ${className}
        ${disabled || isLoading ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      <Plus size={14} />
      {!compact && <span>Stage</span>}
    </DropdownMenuTrigger>
  )

  const triggerWithTooltip = disabled ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-not-allowed">{trigger}</span>
      </TooltipTrigger>
      <TooltipContent side="top">
        <p>{NO_RESUME_SELECTED_MESSAGE}</p>
      </TooltipContent>
    </Tooltip>
  ) : trigger;

  return (
    <DropdownMenu>
      {compact && !disabled ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent side="top">
            <p>Stage</p>
          </TooltipContent>
        </Tooltip>
      ) : (
        triggerWithTooltip
      )}

      <DropdownMenuContent
        className="
          w-44
          p-1.5
          rounded-lg
          border border-[#E5E5E5]
          bg-white
          shadow-lg
        "
        align="center"
        sideOffset={6}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
        }}
      >
        {SortedStages.map((stage: StageEntry) => (
          <DropdownMenuItem
            key={stage.name}
            className="
              h-8 px-2 rounded-lg
              text-sm text-[#404040]
              cursor-pointer outline-none
              hover:bg-[#F5F3EE]
            "
            onClick={() => onOptionClick(stage.name)}
          >
            <span
              className="inline-flex items-center gap-1.5 h-6 px-2 rounded-full text-xs font-medium"
              style={{
                backgroundColor: tintColor(stage.color),
                color: shadeColor(stage.color),
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: stage.color }}
              />
              {stage.name}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


interface RescoreOption {
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
}


interface RescoreButtonProps {
  options: RescoreOption[],
  isLoading?: boolean;
  className?: string;
  disabled?: boolean;
  stages: StagesMap;
  compact?: boolean;
}
function RescoreButton({
  options,
  isLoading,
  className = "",
  disabled = false,
  compact = false,
}: RescoreButtonProps) {


  const trigger = (
    <DropdownMenuTrigger
      aria-label="Re-Score"
      disabled={disabled || isLoading}
      className={`
        inline-flex shrink-0 items-center justify-center gap-1.5
        h-9 rounded-xl
        text-sm font-medium
        border border-[#D9D6CE] bg-white text-[#3A3A3A] hover:bg-[#F5F3EE] hover:border-[#C9C5BA]
        transition-colors cursor-pointer whitespace-nowrap
        ${compact ? "w-9 px-0" : "px-3.5"}
        ${className}
        ${disabled || isLoading ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      <RefreshCw size={14} />
      {!compact && <span>Re-Score</span>}
    </DropdownMenuTrigger>
  )

  const triggerWithTooltip = disabled ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-not-allowed">{trigger}</span>
      </TooltipTrigger>
      <TooltipContent side="top">
        <p>{NO_RESUME_SELECTED_MESSAGE}</p>
      </TooltipContent>
    </Tooltip>
  ) : trigger;

  return (
    <DropdownMenu>
      {compact && !disabled ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent side="top">
            <p>ReScore</p>
          </TooltipContent>
        </Tooltip>
      ) : (
        triggerWithTooltip
      )}

      <DropdownMenuContent
        className="
          w-44
          p-1.5
          rounded-lg
          border border-[#E5E5E5]
          bg-white
          shadow-lg
        "
        align="center"
        sideOffset={6}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
        }}
      >
        {
          options.map((option) => (
            <DropdownMenuItem
              className="
              h-8 px-2 rounded-lg
              text-sm text-[#404040]
              cursor-pointer outline-none
              hover:bg-[#F5F3EE]
            "
              onClick={() => {
                option.onClick()
              }}
            >
              {
                option.icon && <option.icon size={14} className="mr-2" />
              }
              {option.label}


            </DropdownMenuItem>

          ))
        }


      </DropdownMenuContent >
    </DropdownMenu >
  );
}



const TOAST_MESSAGES: Record<string, MultiMutationOptions> = {
  RESCORE: {
    successMessage: "Rescore started successfully",
    errorMessage: "Failed to rescore resumes",
  },

  SHARE: {
    successMessage: "Report generation and delivery queued.",
    errorMessage: "Failed to share resumes",
  },

  EXPORT: {
    successMessage: "Resumes exported successfully",
    errorMessage: "Failed to export resumes",
  },

  CHANGE_STAGE: {
    successMessage: "Stage changed successfully.Will take a few seconds to reflect in the list",
    errorMessage: "Failed to change stage",
  },

  CALL: {
    successMessage: "Calls initiated successfully",
    errorMessage: "Failed to initiate calls",
  },

  ARCHIVE: {
    successMessage: "Resumes archived successfully",
    errorMessage: "Failed to archive resumes",
  },

  UNARCHIVE: {
    successMessage: "Resumes unarchived successfully",
    errorMessage: "Failed to unarchive resumes",
  },

  DELETE: {
    successMessage: "Resumes deleted successfully",
    errorMessage: "Failed to delete resumes",
  },
};
