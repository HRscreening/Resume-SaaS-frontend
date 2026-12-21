import { ArrowUpDown, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SortOrderFilterProps {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

export function SortOrderFilter({ label, value, options, onChange }: SortOrderFilterProps) {
  const selected = options.find((option) => option.value === value);
  const isActive = Boolean(value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className={`group flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none ${isActive
          ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]"
          : "text-[#404040] hover:bg-[#F5F5F5]"}`}
      >
        <ArrowUpDown size={14} className={isActive ? "text-[#C17A3D]" : "text-[#737373]"} aria-hidden="true" />
        <span>{selected?.label ?? (isActive ? "Custom order" : "Default order")}</span>
        <ChevronDown size={14} className="text-[#A3A3A3] transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-44 rounded-lg border border-[#E5E5E5] bg-white p-1 shadow-md">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          <DropdownMenuRadioItem value="" className="min-h-7 cursor-pointer rounded px-2 py-1 pr-6 text-[11px] text-[#404040] [&_svg]:size-3">
            Default order
          </DropdownMenuRadioItem>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="min-h-7 cursor-pointer rounded px-2 py-1 pr-6 text-[11px] text-[#404040] [&_svg]:size-3">
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
