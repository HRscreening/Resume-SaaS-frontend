import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Copy, Download, Globe2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError } from "@/lib/api";
import {
  downloadJobDescription,
  getJobListing,
  prepareJobListing,
  saveStructuredJobData,
  setJobListingApplications,
  setJobListingVisibility,
  type JobListing,
  type StructuredJobData,
} from "@/modules/screening/apis/jobListing.api";
import StructuredJobEditor from "@/modules/screening/components/Screening/StructuredJobEditor";

interface Props {
  screeningId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const queryKey = (id: string) => ["job-listing", id] as const;

export default function JobListingSheet({ screeningId, open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"structured" | "config">("structured");
  const listingQuery = useQuery({
    queryKey: queryKey(screeningId),
    queryFn: ({ signal }) => getJobListing(screeningId, signal),
    enabled: open,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => open && query.state.data?.preparation_status === "pending" ? 4000 : false,
  });
  const listing = listingQuery.data;

  const action = useMutation({
    mutationFn: async (operation: "prepare" | "prepareAndPublish" | "open" | "publish" | "list" | "unlist" | "close") => {
      switch (operation) {
        case "prepare": return prepareJobListing(screeningId);
        case "prepareAndPublish": {
          const prepared = await prepareJobListing(screeningId);
          queryClient.setQueryData(queryKey(screeningId), prepared);
          if (prepared.preparation_status !== "ready" || !prepared.structured_job_data) return prepared;
          await setJobListingApplications(screeningId, true);
          return setJobListingVisibility(screeningId, true);
        }
        case "open": return setJobListingApplications(screeningId, true);
        case "publish": {
          if (!listing?.accepting_public_applications) {
            await setJobListingApplications(screeningId, true);
          }
          return setJobListingVisibility(screeningId, true);
        }
        case "list": return setJobListingVisibility(screeningId, true);
        case "unlist": return setJobListingVisibility(screeningId, false);
        case "close": return setJobListingApplications(screeningId, false);
      }
    },
    onSuccess: (updated: JobListing) => {
      queryClient.setQueryData(queryKey(screeningId), updated);
      if (updated.preparation_status === "failed") {
        toast.error(updated.message || "Job listing preparation failed");
      } else {
        toast.success(updated.message || "Job listing updated");
      }
    },
    onError: (error: Error) => {
      void listingQuery.refetch();
      toast.error(error.message);
    },
  });

  const saveData = useMutation({
    mutationFn: (value: StructuredJobData) => saveStructuredJobData(screeningId, value),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKey(screeningId), updated);
      toast.success("Job description saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const ready = listing?.preparation_status === "ready" && !!listing.structured_job_data;
  const busy = action.isPending;
  const data = listing?.structured_job_data;
  const missingListing = listingQuery.error instanceof ApiError
    && listingQuery.error.status === 404
    && listingQuery.error.message === "Prepare this screening for posting first";

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent
        showOverlay={false}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="!w-full gap-0 overflow-hidden p-0 !z-40 sm:!max-w-[600px]"
      >
        <SheetHeader className="shrink-0 border-b border-[#E8E5DF] bg-[#FBFAF7] px-6 py-5 pr-14">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3E6DA] text-[#A74C19]"><BriefcaseBusiness size={18} /></span>
            <div>
              <SheetTitle className="text-base font-semibold tracking-tight text-[#0F0F0F]">Job post</SheetTitle>
              <p className="mt-0.5 text-xs text-[#737373]">Review your description and publishing settings.</p>
            </div>
            </div>
            {listing?.accepting_public_applications && (
              <Button variant="outline" size="sm" className="mt-1 shrink-0" aria-label="Copy job link" title="Copy job link" onClick={() => void navigator.clipboard.writeText(listing.public_url).then(() => toast.success("Job link copied")).catch(() => toast.error("Could not copy job link"))}>
                <Copy size={14} /><span className="hidden sm:inline">Copy link</span>
              </Button>
            )}
          </div>
        </SheetHeader>

        <div role="tablist" aria-label="Job listing sections" className="flex shrink-0 gap-6 border-b border-[#E8E5DF] px-6">
          <button type="button" role="tab" id="job-listing-structured-tab" aria-controls="job-listing-panel" aria-selected={activeTab === "structured"} onClick={() => setActiveTab("structured")}
            className={`border-b-2 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F0F0F] ${activeTab === "structured" ? "border-[#C85A17] text-[#0F0F0F]" : "border-transparent text-[#737373] hover:text-[#0F0F0F]"}`}>
            Job description
          </button>
          <button type="button" role="tab" id="job-listing-config-tab" aria-controls="job-listing-panel" aria-selected={activeTab === "config"} onClick={() => setActiveTab("config")}
            className={`border-b-2 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F0F0F] ${activeTab === "config" ? "border-[#C85A17] text-[#0F0F0F]" : "border-transparent text-[#737373] hover:text-[#0F0F0F]"}`}>
            Settings
          </button>
        </div>

        <div id="job-listing-panel" role="tabpanel" aria-labelledby={activeTab === "structured" ? "job-listing-structured-tab" : "job-listing-config-tab"} className={`min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-6 sm:px-6 ${activeTab === "structured" ? "bg-[#F7F6F2]" : "bg-white"}`}>
          {listingQuery.isLoading && <div className="flex items-center gap-2 text-[#737373]"><Loader2 size={16} className="animate-spin" />Loading listing…</div>}
          {listingQuery.isError && (
            <div className="space-y-3 text-sm">
              <p className={missingListing ? "text-[#525252]" : "text-red-700"}>
                {missingListing ? "This job has no listing yet. Publish it to prepare the description and make it public." : listingQuery.error instanceof Error ? listingQuery.error.message : "Could not load the listing."}
              </p>
              {missingListing ? (
                <Button onClick={() => action.mutate("prepareAndPublish")} disabled={busy}>
                  {busy && <Loader2 size={14} className="animate-spin" />} Publish job
                </Button>
              ) : <Button variant="outline" onClick={() => void listingQuery.refetch()}>Try again</Button>}
            </div>
          )}
          {listing && (
            <>
              {activeTab === "config" && <section className="rounded-xl border border-[#E8E5DF] bg-[#FBFAF7] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737373]">Preparation</p>
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${listing.preparation_status === "ready" ? "bg-emerald-600" : listing.preparation_status === "failed" ? "bg-red-600" : "bg-amber-500"}`} />
                      <h2 className="text-sm font-semibold text-[#0F0F0F]">{listing.preparation_status === "ready" ? "Ready to publish" : listing.preparation_status === "failed" ? "Needs attention" : "Preparing job description"}</h2>
                    </div>
                  </div>
                  <button type="button" title="Refresh listing" aria-label="Refresh listing" onClick={() => void listingQuery.refetch()} disabled={listingQuery.isFetching || busy} className="rounded-lg p-1.5 text-[#737373] hover:bg-white hover:text-[#0F0F0F] disabled:opacity-50">
                    <RefreshCw size={15} className={listingQuery.isFetching ? "animate-spin" : ""} />
                  </button>
                </div>
                {listing.message && <p className="mt-3 text-sm leading-5 text-[#525252]">{listing.message}</p>}
                {listing.preparation_status === "pending" && <p className="mt-2 text-xs text-[#737373]">Status updates automatically.</p>}
                {listing.checker_findings.length > 0 && (
                  <ul className="mt-3 space-y-2 border-t border-[#E8E5DF] pt-3 text-xs text-[#8A481B]">
                    {listing.checker_findings.map((finding, index) => (
                      <li key={`${finding.field}-${index}`}><strong>{finding.field === "$" ? "Listing" : finding.field}:</strong> {finding.explanation}</li>
                    ))}
                  </ul>
                )}
                {listing.preparation_status !== "ready" && <Button variant="outline" size="sm" className="mt-3" onClick={() => action.mutate("prepare")} disabled={busy}>
                  {listing.preparation_status === "failed" ? "Retry preparation" : "Prepare now"}
                </Button>}
              </section>}

              {data && (
                <div hidden={activeTab !== "structured"}>
                  <StructuredJobEditor value={data} saving={saveData.isPending} onSave={(value) => saveData.mutateAsync(value).then(() => undefined)} />
                </div>
              )}

              {activeTab === "structured" && !data && (
                <p className="text-sm text-[#737373]">{listing.preparation_status === "failed" ? "The job description could not be prepared. Check the findings in Settings." : "The job description is being prepared. You can check its status in Settings."}</p>
              )}

              {activeTab === "config" && <section>
                <div className="mb-2">
                  <h3 className="text-sm font-semibold text-[#0F0F0F]">Publishing</h3>
                  <p className="mt-0.5 text-xs text-[#737373]">Control who can apply and where the job appears.</p>
                </div>
                <div className="divide-y divide-[#E8E5DF]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F0F0F]">Applications</p>
                      <p className="mt-0.5 text-xs text-[#737373]">{listing.accepting_public_applications ? "Open for direct applications" : "Candidates cannot apply"}</p>
                    </div>
                    {listing.accepting_public_applications
                      ? <Button variant="outline" size="sm" onClick={() => action.mutate("close")} disabled={busy}>Close</Button>
                      : ready && <Button variant="outline" size="sm" onClick={() => action.mutate("open")} disabled={busy}>Open</Button>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2"><Globe2 size={15} className="text-[#A74C19]" /><p className="text-sm font-medium text-[#0F0F0F]">HireSort directory</p></div>
                      <p className="mt-0.5 text-xs text-[#737373]">{listing.listed_on_hiresort ? "Visible in public job search" : listing.accepting_public_applications ? "Unlisted; direct applications stay open" : "Not visible in public job search"}</p>
                    </div>
                    {listing.listed_on_hiresort
                      ? <Button variant="outline" size="sm" onClick={() => action.mutate("unlist")} disabled={busy}>Unlist</Button>
                      : ready && <Button size="sm" onClick={() => action.mutate(listing.accepting_public_applications ? "list" : "publish")} disabled={busy}>Publish job</Button>}
                  </div>
                </div>
              </section>}

              {activeTab === "config" && <section className="border-t border-[#E8E5DF] pt-5">
                <h3 className="mb-3 text-sm font-semibold text-[#0F0F0F]">Downloads</h3>
                  <Button variant="outline" size="sm" onClick={() => void downloadJobDescription(screeningId).catch((error: Error) => toast.error(error.message))}>
                    <Download size={14} /> Download JD
                  </Button>
              </section>}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
