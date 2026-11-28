import type { PoolEntry } from "../types";
import { formatScore } from "../scoreExplain";
import { FreshnessBadge } from "./FreshnessBadge";
import { ProspectAvatar } from "./ProspectAvatar";

interface PoolTableProps {
  entries: PoolEntry[];
  onOpen: (entry: PoolEntry) => void;
}

export function PoolTable({ entries, onOpen }: PoolTableProps) {
  if (entries.length === 0) {
    return <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">No one in this pool yet. Run a search to add candidates.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E5E3DF] bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-[#EEECE8] text-left text-xs uppercase tracking-wide text-[#737373]">
            <th className="px-4 py-3 font-semibold">Candidate</th>
            <th className="px-3 py-3 font-semibold">Company</th>
            <th className="px-3 py-3 font-semibold">Location</th>
            <th className="px-3 py-3 font-semibold">Match</th>
            <th className="px-3 py-3 font-semibold">Data</th>
            <th className="px-3 py-3 font-semibold">Contact</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.entry_id} onClick={() => onOpen(e)} className="cursor-pointer border-b border-[#F3F1ED] last:border-0 hover:bg-[#FAFAF8]">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <ProspectAvatar name={e.full_name} photoUrl={null} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#0F0F0F]">{e.full_name ?? "Name hidden"}</p>
                    <p className="max-w-[16rem] truncate text-xs text-[#737373]">{e.current_title ?? ""}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3 text-[#3D3D3D]">{e.current_company ?? ""}</td>
              <td className="px-3 py-3 text-[#3D3D3D]">{e.location ?? ""}</td>
              <td className="px-3 py-3 tabular-nums">{e.score != null ? `${formatScore(e.score)}%` : ""}</td>
              <td className="px-3 py-3"><FreshnessBadge freshness={e.freshness} /></td>
              <td className="px-3 py-3 text-xs text-[#737373]">{e.contact_revealed ? "Revealed" : "Hidden"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
