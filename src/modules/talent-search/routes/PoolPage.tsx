import { useState } from "react";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useScreeningsQuery } from "@/modules/screening/hooks/screening/queries/ListScreenings";
import { useDeleteProspect, usePool, useStopSequence } from "../api";
import { carryJob, poolBackLink } from "../flow";
import { errorText, poolEntryToResult } from "../logic";
import type { JobOption, PoolEntry, SearchResult } from "../types";
import { JobPoolPicker } from "../components/JobPoolPicker";
import { PoolSection } from "../components/PoolSection";
import { ProspectDrawer } from "../components/ProspectDrawer";

const route = getRouteApi("/app-layout/talent-search/pool");
const LINK = "text-sm underline text-[#5C5C5C]";

export default function PoolPage() {
  const { job, from } = route.useSearch();
  const navigate = useNavigate();
  const [open, setOpen] = useState<SearchResult | null>(null);
  const jobsQuery = useScreeningsQuery({ type: "Active" });
  const jobs: JobOption[] = (jobsQuery.data ?? []).map((j) => ({ id: j.id, title: j.title }));
  const title = jobs.find((j) => j.id === job)?.title;
  const pool = usePool(job);
  const forget = useDeleteProspect();
  const stopOutreach = useStopSequence(job);
  const openOutreach = pool.data?.find((e) => e.prospect_id === open?.prospect_id)?.outreach ?? null;
  const back = poolBackLink(from, job);

  const closeDrawer = () => { setOpen(null); forget.reset(); stopOutreach.reset(); };
  const pickJob = (next: string) =>
    navigate({ to: "/talent-search/pool", search: { job: next, ...(from ? { from } : {}) }, replace: true });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F0F0F]">Candidate pool</h1>
          {title && <p className="text-sm text-[#737373]">{title}</p>}
        </div>
        {back.params
          ? <Link to="/talent-search/$id/candidates" params={back.params} search={back.search} className={LINK}>{back.label}</Link>
          : <Link to="/talent-search" search={back.search} className={LINK}>{back.label}</Link>}
      </header>

      {jobs.length > 0 && (
        <section className="rounded-2xl border border-[#E5E3DF] bg-white p-5">
          <JobPoolPicker jobs={jobs} jobId={job ?? ""} onJob={pickJob} />
        </section>
      )}

      {!job && <p className="text-sm text-[#737373]">Choose a job to see its pool.</p>}
      {job && pool.error && <p className="text-sm text-red-600">{errorText(pool.error)}</p>}
      {job && pool.data && (
        <PoolSection
          key={job} screeningId={job} entries={pool.data}
          onOpen={(entry: PoolEntry) => setOpen(poolEntryToResult(entry))}
          onMoreCandidates={() => { setOpen(null); navigate({ to: "/talent-search", search: carryJob(job) }); }}
        />
      )}

      <ProspectDrawer
        result={open} mustHaves={[]} showRaw={false} onClose={closeDrawer}
        onForget={(prospectId) => forget.mutate(prospectId, { onSuccess: () => setOpen(null) })}
        forgetting={forget.isPending} forgetError={forget.error ? errorText(forget.error) : null}
        outreach={openOutreach} onStopOutreach={(enrollmentId) => stopOutreach.mutate(enrollmentId)}
        stoppingOutreach={stopOutreach.isPending} stopOutreachError={stopOutreach.error ? errorText(stopOutreach.error) : null}
      />
    </div>
  );
}
