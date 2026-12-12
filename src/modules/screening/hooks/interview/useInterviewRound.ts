import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, createInterviewInvites } from "@/lib/api";
import { getInterviewCandidateResult } from "@/lib/interviewScorecardApi";
import { ScreeningResultsQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";

export const interviewResultQueryKey = (screeningId: string, resumeId: string) =>
  ["interview-result", screeningId, resumeId] as const;

/** Fetch the heavyweight interview result only for the candidate being viewed. */
export function useInterviewCandidateResult(screeningId: string, resumeId: string) {
  return useQuery({
    queryKey: interviewResultQueryKey(screeningId, resumeId),
    queryFn: () => getInterviewCandidateResult(screeningId, resumeId),
    staleTime: 30_000,
    enabled: Boolean(screeningId && resumeId),
  });
}

/** Invite one candidate. Refreshes the board so the row shows the new link. */
export function useInterviewInvite(screeningId: string, resumeId: string, candidateName?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables?: { emailOverride?: string | null; resend?: boolean }) =>
      createInterviewInvites(
        screeningId,
        [resumeId],
        variables?.emailOverride,
        variables?.resend,
      ),
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ScreeningResultsQueryKeys.screening(screeningId) });
      queryClient.invalidateQueries({ queryKey: interviewResultQueryKey(screeningId, resumeId) });
      const first = res.invites[0];
      if (!first) {
        // The server took the request but invited nobody: already invited,
        // or no longer eligible. A real answer, not a failure.
        toast.message(
          variables?.resend
            ? "The invitation was not resent. The candidate may no longer be eligible."
            : "No invite created. This candidate has already been invited or is not eligible.",
        );
        return;
      }
      toast.success(
        first.emailed
          ? `Invite emailed to ${candidateName ?? "the candidate"}.`
          : "Invite created, but no email was sent. Share the link yourself.",
      );
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        toast.error("Publish the interview round for this job first.");
        return;
      }
      toast.error(err instanceof Error ? err.message : "Could not create the invite.");
    },
  });
}
