import { useEffect, useState } from "react";
import { Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cleanStructuredJobData, type StructuredJobData } from "@/modules/screening/apis/jobListing.api";

interface Props {
  value: StructuredJobData;
  saving: boolean;
  onSave: (value: StructuredJobData) => Promise<void>;
}

type Section = StructuredJobData["sections"][number];
type EditTarget = "title" | "details" | "summary" | `section-${number}` | null;

const inlineField = "block w-full resize-none border-0 border-b border-[#C85A17] bg-transparent px-0 py-1 text-sm text-[#0F0F0F] outline-none focus:border-[#C85A17] [field-sizing:content]";
const subtleField = "mt-1 block w-full border-0 border-b border-[#D4D4D4] bg-transparent px-0 py-1 text-sm text-[#0F0F0F] outline-none focus:border-[#C85A17]";
const editButton = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#737373] opacity-0 transition-opacity hover:bg-[#F5F3EE] hover:text-[#0F0F0F] group-hover/field:opacity-100 group-focus-within/field:opacity-100 [@media(hover:none)]:opacity-100";
const smallAction = "inline-flex items-center gap-1 text-xs font-medium text-[#737373] hover:text-[#0F0F0F]";
const employmentTypes = ["FULL_TIME", "PART_TIME", "CONTRACTOR", "TEMPORARY", "INTERN", "VOLUNTEER", "PER_DIEM", "OTHER"];

function validate(data: StructuredJobData): string | null {
  if (!data.title.trim()) return "Add a job title.";
  if (!data.sections.length) return "Add at least one description section.";
  for (const [index, section] of data.sections.entries()) {
    if (!section.paragraphs.length && !section.bullets.length) return `Add content to section ${index + 1}.`;
    if ([...section.paragraphs, ...section.bullets].some((item) => !item.trim())) return `Remove blank content from section ${index + 1}.`;
  }
  return null;
}

export default function StructuredJobEditor({ value, saving, onSave }: Props) {
  const [base, setBase] = useState(value);
  const [draft, setDraft] = useState(value);
  const [countriesText, setCountriesText] = useState(value.eligible_countries.join(", "));
  const [editing, setEditing] = useState<EditTarget>(null);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(base) || countriesText !== base.eligible_countries.join(", ");

  useEffect(() => {
    if (!dirty && JSON.stringify(value) !== JSON.stringify(base)) {
      setBase(value);
      setDraft(value);
      setCountriesText(value.eligible_countries.join(", "));
    }
  }, [value, base, dirty]);

  function updateSection(index: number, update: (section: Section) => Section) {
    setDraft((current) => ({ ...current, sections: current.sections.map((section, currentIndex) => currentIndex === index ? update(section) : section) }));
  }

  function updateItem(sectionIndex: number, key: "paragraphs" | "bullets", itemIndex: number, text: string) {
    updateSection(sectionIndex, (section) => ({ ...section, [key]: section[key].map((item, index) => index === itemIndex ? text : item) }));
  }

  function discard() {
    setBase(value);
    setDraft(structuredClone(value));
    setCountriesText(value.eligible_countries.join(", "));
    setEditing(null);
    setError(null);
  }

  async function save() {
    const cleaned = cleanStructuredJobData({
      ...draft,
      eligible_countries: countriesText.split(",").map((country) => country.trim()).filter(Boolean),
    });
    const validationError = validate(cleaned);
    if (validationError) { setError(validationError); return; }
    setError(null);
    try {
      await onSave(cleaned);
      setBase(cleaned);
      setDraft(cleaned);
      setCountriesText(cleaned.eligible_countries.join(", "));
      setEditing(null);
    } catch {
      // Keep edits available after a failed request. The parent displays the API error.
    }
  }

  return (
    <section className="space-y-5 text-sm text-[#404040]">
      {dirty && (
        <div className="sticky top-0 z-10 -mx-6 flex items-center justify-between gap-3 border-b border-[#E8E5DF] bg-white px-6 py-2 shadow-sm">
          <span className="text-xs text-[#737373]">Unsaved changes</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={saving} onClick={discard}>Discard</Button>
            <Button size="sm" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save changes"}</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}

      <div className="group/field relative pr-8">
        <div className="flex items-start justify-between gap-2">
          {editing === "title" ? (
            <input autoFocus aria-label="Job title" className={`${inlineField} text-lg font-semibold`} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") setEditing(null); }} />
          ) : <h2 className="text-lg font-semibold text-[#0F0F0F]">{draft.title || "Job title"}</h2>}
          <button type="button" className={editButton} onClick={() => setEditing(editing === "title" ? null : "title")}><Pencil size={12} />{editing === "title" ? "Done" : "Edit"}</button>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label="How to edit the job description" className="absolute right-0 top-0 inline-flex h-6 w-6 items-center justify-center rounded-full text-[#737373] hover:bg-[#F5F3EE] hover:text-[#0F0F0F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F0F0F]">
              <Info size={15} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" sideOffset={8} className="max-w-64 leading-5">
            Select Edit beside a field or section, make your changes, then select Save changes. Use Add section to include more content.
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="group/field border-b border-[#E8E5DF] pb-4">
        <div className="flex items-start justify-between gap-2">
          {editing === "details" ? (
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <label className="text-xs text-[#737373]">Company
                <input className={subtleField} value={draft.company_name ?? ""} onChange={(event) => setDraft({ ...draft, company_name: event.target.value || null })} />
              </label>
              <label className="text-xs text-[#737373]">Locality
                <input className={subtleField} value={draft.location_locality ?? ""} onChange={(event) => setDraft({ ...draft, location_locality: event.target.value || null })} />
              </label>
              <label className="text-xs text-[#737373]">Country
                <input className={subtleField} value={draft.location_country ?? ""} onChange={(event) => setDraft({ ...draft, location_country: event.target.value || null })} />
              </label>
              <label className="text-xs text-[#737373]">Work arrangement
                <select className={subtleField} value={draft.fully_remote === null ? "unknown" : draft.fully_remote ? "remote" : "other"} onChange={(event) => setDraft({ ...draft, fully_remote: event.target.value === "unknown" ? null : event.target.value === "remote" })}>
                  <option value="unknown">Not specified</option><option value="remote">Fully remote</option><option value="other">Not fully remote</option>
                </select>
              </label>
              <label className="text-xs text-[#737373]">Employment type
                <select className={subtleField} value={draft.employment_type ?? ""} onChange={(event) => setDraft({ ...draft, employment_type: event.target.value || null })}>
                  <option value="">Not specified</option>{employmentTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}
                </select>
              </label>
              <label className="text-xs text-[#737373]">Apply by
                <input type="date" className={subtleField} value={draft.application_deadline ?? ""} onChange={(event) => setDraft({ ...draft, application_deadline: event.target.value || null })} />
              </label>
              <label className="text-xs text-[#737373] sm:col-span-2">Eligible countries, separated by commas
                <input className={subtleField} value={countriesText} onChange={(event) => setCountriesText(event.target.value)} />
              </label>
            </div>
          ) : (
            <div className="min-w-0 space-y-1 text-[#737373]">
              {draft.company_name && <p>{draft.company_name}</p>}
              <p className="text-xs">{[draft.location_locality, draft.location_country, draft.fully_remote ? "Remote" : null, draft.employment_type?.replaceAll("_", " ")].filter(Boolean).join(" · ") || "Location and employment details"}</p>
              {draft.application_deadline && <p className="text-xs">Apply by {draft.application_deadline}</p>}
            </div>
          )}
          <button type="button" className={editButton} onClick={() => setEditing(editing === "details" ? null : "details")}><Pencil size={12} />{editing === "details" ? "Done" : "Edit"}</button>
        </div>
      </div>

      <div className="group/field">
        <div className="flex items-start justify-between gap-2">
          {editing === "summary" ? (
            <textarea autoFocus aria-label="Job summary" rows={3} className={inlineField} value={draft.summary ?? ""} onChange={(event) => setDraft({ ...draft, summary: event.target.value || null })} />
          ) : <p className="min-w-0 whitespace-pre-line leading-6 text-[#404040]">{draft.summary || <span className="text-[#A0A0A0]">Add a summary</span>}</p>}
          <button type="button" className={editButton} onClick={() => setEditing(editing === "summary" ? null : "summary")}><Pencil size={12} />{editing === "summary" ? "Done" : "Edit"}</button>
        </div>
      </div>

      <div className="space-y-5 border-t border-[#E8E5DF] pt-4">
        {draft.sections.map((section, sectionIndex) => {
          const active = editing === `section-${sectionIndex}`;
          return <div key={sectionIndex} className="group/field space-y-2 border-b border-[#E8E5DF] pb-5 last:border-b-0">
            <div className="flex items-start justify-between gap-2">
              {active ? <input autoFocus aria-label={`Section ${sectionIndex + 1} heading`} className={`${inlineField} font-semibold`} placeholder="Section heading" value={section.heading ?? ""} onChange={(event) => updateSection(sectionIndex, (current) => ({ ...current, heading: event.target.value || null }))} />
                : <h3 className="font-semibold text-[#0F0F0F]">{section.heading || `Section ${sectionIndex + 1}`}</h3>}
              <button type="button" className={editButton} onClick={() => setEditing(active ? null : `section-${sectionIndex}`)}><Pencil size={12} />{active ? "Done" : "Edit"}</button>
            </div>
            {active ? <div className="space-y-3">
              {section.paragraphs.map((paragraph, itemIndex) => <div key={`p-${itemIndex}`} className="flex items-start gap-2">
                <textarea aria-label={`Section ${sectionIndex + 1} paragraph ${itemIndex + 1}`} className={inlineField} rows={2} value={paragraph} onChange={(event) => updateItem(sectionIndex, "paragraphs", itemIndex, event.target.value)} />
                <button type="button" aria-label="Remove paragraph" className="mt-1 text-[#A0A0A0] hover:text-red-700" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, paragraphs: current.paragraphs.filter((_, index) => index !== itemIndex) }))}><Trash2 size={14} /></button>
              </div>)}
              {section.bullets.map((bullet, itemIndex) => <div key={`b-${itemIndex}`} className="flex items-start gap-2">
                <span className="pt-1">•</span>
                <textarea aria-label={`Section ${sectionIndex + 1} bullet ${itemIndex + 1}`} className={inlineField} rows={1} value={bullet} onChange={(event) => updateItem(sectionIndex, "bullets", itemIndex, event.target.value)} />
                <button type="button" aria-label="Remove bullet" className="mt-1 text-[#A0A0A0] hover:text-red-700" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, bullets: current.bullets.filter((_, index) => index !== itemIndex) }))}><Trash2 size={14} /></button>
              </div>)}
              <div className="flex flex-wrap gap-4 pt-1">
                <button type="button" className={smallAction} onClick={() => updateSection(sectionIndex, (current) => ({ ...current, paragraphs: [...current.paragraphs, ""] }))}><Plus size={12} />Paragraph</button>
                <button type="button" className={smallAction} onClick={() => updateSection(sectionIndex, (current) => ({ ...current, bullets: [...current.bullets, ""] }))}><Plus size={12} />Bullet</button>
                <button type="button" className="ml-auto inline-flex items-center gap-1 text-xs text-red-700" onClick={() => { setDraft((current) => ({ ...current, sections: current.sections.filter((_, index) => index !== sectionIndex) })); setEditing(null); }}><Trash2 size={12} />Remove section</button>
              </div>
            </div> : <>
              {section.paragraphs.map((paragraph, index) => <p key={index} className="whitespace-pre-line leading-6">{paragraph}</p>)}
              {section.bullets.length > 0 && <ul className="list-disc space-y-1 pl-5">{section.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}</ul>}
            </>}
          </div>;
        })}
        <button type="button" className={smallAction} onClick={() => { setEditing(`section-${draft.sections.length}`); setDraft((current) => ({ ...current, sections: [...current.sections, { heading: null, paragraphs: [""], bullets: [] }] })); }}><Plus size={13} />Add section</button>
      </div>
    </section>
  );
}
