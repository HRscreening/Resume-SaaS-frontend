import type { PoolEntry } from "../types";
import { formatScore } from "../scoreExplain";
import { REVEAL_CREDITS, poolSkillColumns } from "../pool";
import { outreachLabel } from "../outreach";
import { FreshnessBadge } from "./FreshnessBadge";
import { LinkedInIcon } from "./LinkedInIcon";
import { ProspectAvatar } from "./ProspectAvatar";
import { SkillMark } from "./SkillMark";

interface PoolTableProps {
  entries: PoolEntry[];
  onOpen: (entry: PoolEntry) => void;
  selected: ReadonlySet<string>;
  onToggle: (entryId: string) => void;
  onToggleAll: () => void;
  onReveal: (entry: PoolEntry) => void;
  revealingId: string | null;
  // The Pool has rows but the filters hide them all.
  filtered?: boolean;
}

function ContactCell({ entry, revealing, onReveal }: { entry: PoolEntry; revealing: boolean; onReveal: () => void }) {
  if (entry.contact_revealed) {
    return (
      <div className="space-y-0.5 text-xs text-[#3D3D3D]">
        {entry.email_masked && <p>{entry.email_masked}</p>}
        {entry.phone_masked && <p>{entry.phone_masked}</p>}
        {!entry.email_masked && !entry.phone_masked && <p className="text-[#737373]">Revealed</p>}
      </div>
    );
  }
  return (
    <button
      type="button" disabled={revealing} onClick={(e) => { e.stopPropagation(); onReveal(); }}
      className="rounded-md border border-[#E5E3DF] px-2 py-1 text-xs font-medium disabled:opacity-50"
    >
      {revealing ? "Revealing…" : `Reveal (${REVEAL_CREDITS} credits)`}
    </button>
  );
}

export function PoolTable({ entries, onOpen, selected, onToggle, onToggleAll, onReveal, revealingId, filtered }: PoolTableProps) {
  if (entries.length === 0) {
    return <p className="rounded-xl bg-[#FAFAF8] p-4 text-sm text-[#3D3D3D]">{filtered ? "No one matches these filters." : "No one in this pool yet. Run a search to add candidates."}</p>;
  }
  const skills = poolSkillColumns(entries);
  const allSelected = entries.every((e) => selected.has(e.entry_id));
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E5E3DF] bg-white">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="border-b border-[#EEECE8] text-left text-xs uppercase tracking-wide text-[#737373]">
            <th className="w-10 px-4 py-3">
              <input type="checkbox" aria-label="Select all" checked={allSelected} onChange={onToggleAll} />
            </th>
            <th className="px-3 py-3 font-semibold">Candidate</th>
            <th className="px-3 py-3 font-semibold">Company</th>
            <th className="px-3 py-3 font-semibold">Location</th>
            <th className="px-3 py-3 font-semibold">Match</th>
            {skills.map((skill) => (
              <th key={skill} className="px-2 py-3 text-center font-semibold normal-case">{skill}</th>
            ))}
            <th className="px-3 py-3 font-semibold">Data</th>
            <th className="px-3 py-3 font-semibold">Contact</th>
            <th className="px-3 py-3 font-semibold">Outreach</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.entry_id} onClick={() => onOpen(e)} className="cursor-pointer border-b border-[#F3F1ED] last:border-0 hover:bg-[#FAFAF8]">
              <td className="px-4 py-3" onClick={(ev) => ev.stopPropagation()}>
                <input
                  type="checkbox" aria-label={`Select ${e.full_name ?? "candidate"}`}
                  checked={selected.has(e.entry_id)} onChange={() => onToggle(e.entry_id)}
                />
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <ProspectAvatar name={e.full_name} photoUrl={e.photo_url} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-medium text-[#0F0F0F]">{e.full_name ?? "Name hidden"}</p>
                      {e.linkedin_url && (
                        <a href={e.linkedin_url} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()} className="text-[#0A66C2]" aria-label="LinkedIn profile">
                          <LinkedInIcon className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="max-w-[16rem] truncate text-xs text-[#737373]">{e.current_title ?? ""}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3 text-[#3D3D3D]">{e.current_company ?? ""}</td>
              <td className="px-3 py-3 text-[#3D3D3D]">{e.location ?? ""}</td>
              <td className="px-3 py-3 tabular-nums">{e.score != null ? `${formatScore(e.score)}%` : ""}</td>
              {skills.map((skill) => (
                <td key={skill} className="px-2 py-3 text-center">
                  <span className="inline-flex justify-center"><SkillMark verdict={e.skill_verdicts[skill]} /></span>
                </td>
              ))}
              <td className="px-3 py-3"><FreshnessBadge freshness={e.freshness} /></td>
              <td className="px-3 py-3">
                <ContactCell entry={e} revealing={revealingId === e.entry_id} onReveal={() => onReveal(e)} />
              </td>
              <td className="px-3 py-3 text-xs text-[#3D3D3D]">{outreachLabel(e.outreach)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
