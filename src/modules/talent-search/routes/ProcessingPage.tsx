import { useEffect, useState } from "react";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useApprove, useSearch } from "../api";
import { processingOutcome, processingSteps } from "../flow";
import { errorText } from "../logic";
import { ProcessingSteps } from "../components/ProcessingSteps";

const route = getRouteApi("/app-layout/talent-search/$id/processing");
const CLOCK_MS = 3000;

export default function ProcessingPage() {
  const { id } = route.useParams();
  const { job } = route.useSearch();
  const navigate = useNavigate();
  const search = useSearch(id);
  const approve = useApprove(id);
  const [now, setNow] = useState(() => new Date());
  const s = search.data;
  const outcome = s ? processingOutcome(s, now) : "wait";
  const jobSearch = job ? { job } : {};

  // Polling stops once a search goes stale, so a clock re-evaluates the 20-minute rule while we wait.
  useEffect(() => {
    if (outcome !== "wait") return;
    const timer = setInterval(() => setNow(new Date()), CLOCK_MS);
    return () => clearInterval(timer);
  }, [outcome]);

  useEffect(() => {
    if (s && outcome === "ready") navigate({ to: "/talent-search/$id/candidates", params: { id }, search: jobSearch, replace: true });
    // A search that was never approved has nothing to wait for.
    else if (s && !s.jd_approved && outcome === "wait") navigate({ to: "/talent-search/$id", params: { id }, search: jobSearch, replace: true });
  }, [s, outcome, id, job]);

  if (search.isError) {
    return (
      <div className="mx-auto max-w-xl space-y-3 p-8">
        <p className="text-sm text-red-600">{errorText(search.error)}</p>
        <Link to="/talent-search" className="text-sm font-medium text-[#C85A17]">Start a new search</Link>
      </div>
    );
  }
  if (!s) return <div className="p-8 text-sm text-[#737373]">Loading…</div>;

  if (outcome === "failed") {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-semibold text-[#0F0F0F]">The search didn't finish</h1>
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{s.error ?? "The search failed. Please try again."}</p>
        {approve.error && <p role="alert" className="text-sm text-red-600">{errorText(approve.error)}</p>}
        <div className="flex items-center gap-4">
          <Link to="/talent-search/$id" params={{ id }} search={jobSearch} className="text-sm underline text-[#5C5C5C]">Back to JD</Link>
          <button
            type="button" disabled={approve.isPending} onClick={() => approve.mutate()}
            className="rounded-xl bg-[#C85A17] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {approve.isPending ? "Starting…" : "Try again"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 p-8">
      <h1 className="text-xl font-semibold text-[#0F0F0F]">Finding your candidates</h1>
      <ProcessingSteps steps={processingSteps(s)} />
      <p className="text-xs text-[#737373]">This usually takes a minute or two. You will land on the candidates page by itself.</p>
    </div>
  );
}
