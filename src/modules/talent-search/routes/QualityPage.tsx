import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMetrics } from "../api";
import { errorText, sourceLabel } from "../logic";
import { PROVIDERS, rangeBounds, rateLabel, type Metrics, type Rate } from "../metrics";

const RANGES = [{ days: 30, label: "Last 30 days" }, { days: 90, label: "Last 90 days" }];

interface CardProps { title: string; hint: string; body: string }

function RateCard({ title, hint, body }: CardProps) {
  return (
    <div className="rounded-2xl border border-[#E5E3DF] bg-white p-5" data-rate-card>
      <p className="text-sm text-[#737373]">{title}</p>
      <p className="mt-1 text-xl font-semibold text-[#0F0F0F]">{body}</p>
      <p className="mt-1 text-xs text-[#737373]">{hint}</p>
    </div>
  );
}

function cards(m: Metrics, provider: string): CardProps[] {
  const rate = (r: Rate | null) => rateLabel(r);
  return [
    { title: "Verified contacts", hint: "Revealed contacts that checked out", body: rate(m.verified_contact) },
    {
      title: "Duplicates", hint: "Profiles found more than once",
      body: m.duplicate === null && provider ? "Not split by provider" : rate(m.duplicate),
    },
    { title: "Stale data", hint: "Profiles not refreshed recently", body: rate(m.stale) },
    { title: "Recruiter acceptance", hint: "Candidates recruiters kept", body: rate(m.acceptance) },
    { title: "Reply rate", hint: "Replies to outreach", body: "Available with outreach" },
    { title: "Interview conversion", hint: "Contacted candidates who interviewed", body: "Available with outreach" },
  ];
}

export default function QualityPage() {
  const [days, setDays] = useState(30);
  const [provider, setProvider] = useState("");
  // The window is fixed per selection so the query key stays stable across renders.
  const range = useMemo(() => rangeBounds(days, new Date()), [days]);
  const metrics = useMetrics(range, provider);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F0F0F]">Data quality</h1>
          <p className="text-sm text-[#737373]">How reliable the sourced candidate data has been for your account.</p>
        </div>
        <Link to={"/talent-search" as never} className="text-sm underline text-[#5C5C5C]">Back to Find candidates</Link>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button
              key={r.days} type="button" aria-pressed={days === r.days} onClick={() => setDays(r.days)}
              className={`rounded-full border px-3 py-1 text-sm ${days === r.days ? "border-[#C85A17] bg-[#FDF1E8] text-[#C85A17]" : "border-[#E5E3DF] bg-white text-[#3D3D3D]"}`}
            >{r.label}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-[#737373]">
          Provider
          <select className="h-8 rounded-lg border border-[#E5E3DF] bg-white px-2.5 text-sm" value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="">All providers</option>
            {PROVIDERS.map((p) => <option key={p} value={p}>{sourceLabel(p)}</option>)}
          </select>
        </label>
      </div>

      {metrics.isLoading && <p className="text-sm text-[#737373]">Loading your data quality numbers…</p>}
      {metrics.error && <p role="alert" className="text-sm text-red-600">{errorText(metrics.error)}</p>}

      {metrics.data && (
        <>
          <p className="text-sm text-[#3D3D3D]">
            {metrics.data.searches} searches and {metrics.data.prospects} candidates in this period.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards(metrics.data, provider).map((c) => <RateCard key={c.title} {...c} />)}
          </div>
        </>
      )}
    </div>
  );
}
