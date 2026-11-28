import { Check, Minus, X } from "lucide-react";
import type { SkillVerdict } from "../types";

export function SkillMark({ verdict }: { verdict?: SkillVerdict }) {
  if (verdict?.verdict === "yes") return <Check size={16} className="text-green-600" aria-label="Has skill" />;
  if (verdict?.verdict === "no") return <X size={16} className="text-red-500" aria-label="Lacks skill" />;
  return <Minus size={16} className="text-[#C9C6C0]" aria-label="Unknown" />;
}
