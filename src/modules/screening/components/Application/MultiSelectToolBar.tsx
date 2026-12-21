import { useState } from 'react'
import { useSelectedApplications } from "@/modules/screening/hooks/application/custom/useSelectedApplication"
import {
  Download,
  Plus,
  Share2,
  PhoneCall,
  ScanSearch,
  FileText,
  Archive,
  ArchiveRestore,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useErrorToast } from "@/lib/useErrorToast";
import { ResumeSections } from "@/modules/screening/types/screening.type"
import { useMultiApplicationResumeUtility, type MultiMutationOptions } from "@/modules/screening/hooks/application/queries/application.hook"
import { archiveResumeMulti, deleteResumeMulti, undeleteResumeMulti, unarchiveResumeMulti, downloadSelectedResumes, } from "@/modules/screening/apis/screenings.api"
import { exportSelectedApplications } from "@/modules/screening/apis/addApplications"
import { UtilityButton } from "@/modules/screening/components/shared/MultiSelectUtilityButton"
import { useCompactToolbar } from "@/modules/screening/hooks/shared/useCompactToolbar"
import {useScoringMutation} from "@/modules/screening/hooks/shared/useScoringMutation"
import { useScreenLimits } from "@/modules/screening/hooks/shared/useScreenLimits"
import { screenBlock, screeningErrorMessage } from "@/modules/screening/utils/batchLimit"
import { useAccount } from "@/hooks/useAccount"
import { AnalyticsEvent, useAnalytics } from "@/analytics";




function getIdsFromSet(set: Set<string>): string[] {
  return Array.from(set);
}

const NO_APPLICATION_SELECTED_MESSAGE = "Select at least one application to use this action.";

interface CandidateMultiSelectToolBarProps {
  type: ResumeSections,
  applications: import('../../types/application.type').Application[];
  totalMatchingCount: number;
  analysisOpen: boolean;
  onTabChange?: (tab: "Applications" | "Screening") => void;
}

const CandidateMultiSelectToolBar = ({
  type,
  analysisOpen,
  onTabChange,
  applications,
  totalMatchingCount
}: CandidateMultiSelectToolBarProps) => {

  const { screening_id, selectedApplications, clearSelection, showSelectedOnly, setShowSelectedOnly } = useSelectedApplications()
  const { canWrite } = useAccount()
  const selectedResumeIds = () => {
    const ids = [...selectedApplications].map(id => applications.find(item => item.id === id)?.resume_id);
    if (ids.some(id => !id)) {
      const message = 'Load all selected applications with available resumes before using this action.';
      toast.error(message);
      throw new Error(message);
    }
    return [...new Set(ids as string[])];
  };
  const analytics = useAnalytics();

  const [isResumeDownloading, setIsResumeDownloading] = useState(false)


  function cancelMultiSelectMode() {
    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "cancel", selectedCount: totalSelected });
    clearSelection()
  }


  const totalSelected = selectedApplications.size
  const screenLimits = useScreenLimits()
  const limitBlock = screenBlock(totalSelected, screenLimits)

  const multiArchiveMutation = useMultiApplicationResumeUtility(archiveResumeMulti, TOAST_MESSAGES.ARCHIVE)
  const multiUnarchiveMutation = useMultiApplicationResumeUtility(unarchiveResumeMulti, TOAST_MESSAGES.UNARCHIVE)
  const multiDeleteMutation = useMultiApplicationResumeUtility(deleteResumeMulti, TOAST_MESSAGES.DELETE)
  const multiUndeleteMutation = useMultiApplicationResumeUtility(undeleteResumeMulti, {
    successMessage: "Applications restored successfully",
    errorMessage: "Failed to restore applications",
  })
  const multiScoreMutation = useScoringMutation(TOAST_MESSAGES.SCORE)
  const showError = useErrorToast()
  const multiExportMutation = useMultiApplicationResumeUtility(exportSelectedApplications, { ...TOAST_MESSAGES.EXPORT, refresh: false })

  const closeToolBar = () => {
    clearSelection()
  }


  async function handleExport() {

    if (!totalSelected) {
      toast.error("No candidates selected for export.");
      return;
    }

    analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "export", selectedCount: totalSelected });
    try {
      // const { blob, filename } = await exportResults(id, queryState);
      const { blob, filename } = await multiExportMutation.mutateAsync({ screeningId: screening_id, resumeIds: selectedResumeIds() }, { onSuccess: closeToolBar });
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

    if (selectedApplications.size === 0) {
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


  async function submitScreen() {
        analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "screen", selectedCount: totalSelected });
        if (selectedApplications.size === 0) {
            toast.error("No candidates selected for Screening.");
            return;
        }
        if (limitBlock) {
            analytics.track(AnalyticsEvent.SCREENING_BLOCKED, { screeningId: screening_id, operation: "screen", selectedCount: totalSelected, reason: limitBlock.reason, allowed: limitBlock.allowed });
            toast.error(limitBlock.message);
            return;
        }

        try {
            const resume_ids = selectedResumeIds();
            const res = await multiScoreMutation.mutateAsync({ screeningId: screening_id, resumeIds: resume_ids });
            toast.success(res.message || "Candidates scoring batch started successfully.");
            closeToolBar()
            onTabChange?.("Screening");
        }
        catch (error) {
            const message = screeningErrorMessage(error, "Error Screening candidates. Please try again.");
            analytics.track(AnalyticsEvent.SCREENING_FAILED, { screeningId: screening_id, operation: "screen", selectedCount: totalSelected, status: (error as { status?: number } | null)?.status ?? null, message });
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
          {totalSelected > 0 &&
            <UtilityButton title="Cancel" onClick={cancelMultiSelectMode} variant="ghost" Icon={compact ? X : undefined} compact={compact} />
          }



          <UtilityButton title="Export"
            onClick={handleExport}
            Icon={FileText} compact={compact} isLoading={multiExportMutation.isPending}
            disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />


          <UtilityButton title="Resume" onClick={handleResumeDownload} Icon={Download} compact={compact} isLoading={isResumeDownloading}
            disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />

          {/* <UtilityButton title="Share" onClick={() => { multiShareMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedApplications) }, { onSuccess: closeToolBar }) }} Icon={Share2} compact={compact} isLoading={multiShareMutation.isPending} /> */}


          {canWrite && (
            <UtilityButton title="Screen"
              dataGuide="applications_screen"
              onClick={submitScreen}
              Icon={ScanSearch} compact={compact} isLoading={multiScoreMutation.isPending} variant='primary'
              disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />
          )}

          {canWrite && (type === "Active" || type === "Archived") && (
            <div className="h-5 w-px bg-[#E5E2DA] mx-1" />
          )}

          {canWrite && type === "Active" && (
            <UtilityButton title="Archive" onClick={() => {
              analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "archive", selectedCount: totalSelected });
              multiArchiveMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedApplications) }, { onSuccess: closeToolBar });
            }} Icon={Archive} variant="danger" compact={compact} isLoading={multiArchiveMutation.isPending}
              disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />
          )}
          {canWrite && type === "Deleted" && (
            <UtilityButton title="Restore" onClick={() => {
              analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "undelete", selectedCount: totalSelected });
              multiUndeleteMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedApplications) }, { onSuccess: closeToolBar });
            }} Icon={ArchiveRestore} compact={compact} isLoading={multiUndeleteMutation.isPending}
              disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />
          )}
          {canWrite && type === "Archived" && (
            <>
              <UtilityButton title="Unarchive" onClick={() => {
                analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "unarchive", selectedCount: totalSelected });
                multiUnarchiveMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedApplications) }, { onSuccess: closeToolBar });
              }} Icon={ArchiveRestore} compact={compact} isLoading={multiUnarchiveMutation.isPending}
                disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />
              <UtilityButton title="Delete" onClick={() => {
                analytics.track(AnalyticsEvent.MULTI_SELECT_ACTION, { screeningId: screening_id, operation: "delete", selectedCount: totalSelected });
                multiDeleteMutation.mutate({ screeningId: screening_id, resumeIds: getIdsFromSet(selectedApplications) }, { onSuccess: closeToolBar });
              }} Icon={Trash2} variant="danger" compact={compact} isLoading={multiDeleteMutation.isPending}
                disabled={!totalSelected} disabledReason={NO_APPLICATION_SELECTED_MESSAGE} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default CandidateMultiSelectToolBar


// UtilityButton — variant-driven, and collapses to icon-only + tooltip in compact mode


const TOAST_MESSAGES: Record<string, MultiMutationOptions> = {
  RESCORE: {
    successMessage: "Rescore started successfully",
    errorMessage: "Failed to rescore resumes",
  },
  SCORE: {
    successMessage: "Screening started successfully",
    errorMessage: "Failed to start screening",
  },

  SHARE: {
    successMessage: "Resumes shared successfully",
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
