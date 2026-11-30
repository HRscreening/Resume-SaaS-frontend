import { useState } from "react";
import { useDeleteProspect, usePool } from "../api";
import { errorText, poolEntryToResult } from "../logic";
import type { PoolEntry, SearchResult } from "../types";
import { PoolSection } from "./PoolSection";
import { ProspectDrawer } from "./ProspectDrawer";

// A job's candidate pool on the start page, with the profile drawer.
export function StartPool({ jobId, title }: { jobId: string; title?: string }) {
  const pool = usePool(jobId);
  const forget = useDeleteProspect();
  const [open, setOpen] = useState<SearchResult | null>(null);
  const close = () => { setOpen(null); forget.reset(); };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-[#0F0F0F]">Candidate pool{title ? `: ${title}` : ""}</h2>
      {pool.error && <p className="text-sm text-red-600">{errorText(pool.error)}</p>}
      {pool.data && (
        <PoolSection
          screeningId={jobId}
          entries={pool.data}
          onOpen={(entry: PoolEntry) => setOpen(poolEntryToResult(entry))}
          onMoreCandidates={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        />
      )}
      <ProspectDrawer
        result={open} mustHaves={[]} showRaw={false} onClose={close}
        onForget={(prospectId) => forget.mutate(prospectId, { onSuccess: () => setOpen(null) })}
        forgetting={forget.isPending}
        forgetError={forget.error ? errorText(forget.error) : null}
      />
    </section>
  );
}
