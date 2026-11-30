import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useScreeningsQuery } from "@/modules/screening/hooks/screening/queries/ListScreenings";
import { cacheChatSearch, createSearch, useChat, useSearch, useSearches } from "../api";
import { carryJob, legacyTarget, recentTarget } from "../flow";
import { chatPayload, errorText } from "../logic";
import { JobPoolPicker } from "../components/JobPoolPicker";
import { StartPool } from "../components/StartPool";
import type { JobOption } from "../types";

const route = getRouteApi("/app-layout/talent-search");
const PLACEHOLDER = "Tell us who you are hiring, or paste a job description. For example: Senior React and Node engineers in Noida, in office, 5+ years.";

function LegacyRedirect({ id, job }: { id: string; job: string | undefined }) {
  const navigate = useNavigate();
  const legacy = useSearch(id);
  useEffect(() => {
    if (!legacy.data) return;
    const to = legacyTarget(legacy.data) === "candidates" ? "/talent-search/$id/candidates" : "/talent-search/$id";
    navigate({ to, params: { id }, search: job ? { job } : {}, replace: true });
  }, [id, job, legacy.data, navigate]);

  if (!legacy.isError) return <div className="p-8 text-sm text-[#737373]">Opening your search…</div>;
  return (
    <div className="mx-auto max-w-xl space-y-3 p-8">
      <p className="text-sm text-red-600">{errorText(legacy.error)}</p>
      <Link to="/talent-search" className="text-sm font-medium text-[#C85A17]">Start a new search</Link>
    </div>
  );
}

export default function TalentStartPage() {
  const { id, job } = route.useSearch();
  return id ? <LegacyRedirect id={id} job={job} /> : <StartScreen key={job ?? ""} job={job} />;
}

function StartScreen({ job }: { job: string | undefined }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState("");
  // null until the recruiter picks: the Pool starts on the job the page was opened for (?job=).
  const [poolChoice, setPoolChoice] = useState<string | null>(null);
  const poolJob = poolChoice ?? job ?? "";
  const fileRef = useRef<HTMLInputElement>(null);
  const chat = useChat(undefined);
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: (file: File) => createSearch({ file }),
    onSuccess: (search) => cacheChatSearch(qc, search),
  });
  const searches = useSearches();
  const jobsQuery = useScreeningsQuery({ type: "Active" });
  const jobs: JobOption[] = (jobsQuery.data ?? []).map((j) => ({ id: j.id, title: j.title }));
  const busy = chat.isPending || upload.isPending;
  const error = chat.error ?? upload.error;
  const open = (searchId: string) => navigate({ to: "/talent-search/$id", params: { id: searchId }, search: carryJob(job) });

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    chat.mutate(chatPayload(text, false), { onSuccess: (data) => open(data.search.id) });
  };
  const pick = (file: File | undefined) => {
    if (file && !busy) upload.mutate(file, { onSuccess: (search) => open(search.id) });
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 p-4 sm:p-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[#0F0F0F]">Find candidates</h1>
        <p className="text-sm text-[#737373]">Describe the role and we will write the job description with you.</p>
      </div>

      <section className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-4">
        <textarea
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          rows={4}
          placeholder={PLACEHOLDER}
          className="w-full resize-none rounded-xl border border-[#E5E3DF] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C85A17]/30 disabled:opacity-50"
        />
        {error && <p role="alert" className="text-sm text-red-600">{errorText(error)}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm disabled:opacity-40">
            <Upload size={14} />{upload.isPending ? "Reading your JD…" : "Upload a JD instead"}
          </button>
          <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <button type="button" disabled={busy || draft.trim() === ""} onClick={send} className="rounded-lg bg-[#C85A17] px-5 py-2 text-sm font-medium text-white disabled:opacity-40">
            {chat.isPending ? "Writing your JD..." : "Start"}
          </button>
        </div>
      </section>

      {(searches.data ?? []).length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[#0F0F0F]">Recent searches</h2>
          <ul className="divide-y divide-[#EEECE8] rounded-2xl border border-[#E5E3DF] bg-white">
            {(searches.data ?? []).map((item) => (
              <li key={item.id}>
                <Link
                  to={recentTarget(item) === "candidates" ? "/talent-search/$id/candidates" : "/talent-search/$id"}
                  params={{ id: item.id }}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-[#FAFAF8]"
                >
                  <span className="truncate font-medium text-[#0F0F0F]">{item.title || "Untitled search"}</span>
                  <span className="shrink-0 text-xs text-[#737373]">{item.approved ? `${item.found_count} found` : "Draft"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {jobs.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-[#E5E3DF] bg-white p-5">
          <JobPoolPicker jobs={jobs} jobId={poolJob} onJob={setPoolChoice} />
        </section>
      )}
      {poolJob && <StartPool jobId={poolJob} title={jobs.find((j) => j.id === poolJob)?.title} />}
    </div>
  );
}
