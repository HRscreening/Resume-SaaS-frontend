import { useState, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";

interface Option {
  value: string;
  label: string;
  dot?: string;
}

interface MultiSelectPopoverProps {
  label: string;
  options: ReadonlyArray<Option>;
  value: string[] | undefined;
  onChange: (next: string[]) => void;
  icon?: ReactNode;
  emptyHint?: string;
}

export function MultiSelectPopover({
  label,
  options,
  value,
  onChange,
  icon,
  emptyHint = "No options",
}: MultiSelectPopoverProps) {
  const [open, setOpen] = useState(false);
  const selected = value ?? [];
  const count = selected.length;
  const isActive = count > 0;

  function toggle(option: string) {
    const next = new Set(selected);
    if (next.has(option)) next.delete(option);
    else next.add(option);
    onChange([...next]);
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className={`flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none ${isActive
          ? "border border-[#F0D9B5] bg-[#FBF1E4] text-[#8A6D46]"
          : "text-[#404040] hover:bg-[#F5F5F5]"}`}
      >
        {icon && <span className={isActive ? "text-[#C17A3D]" : "text-[#737373]"}>{icon}</span>}
        <span>{label}{count > 0 && ` (${count})`}</span>
        <ChevronDown size={14} className={`text-[#A3A3A3] transition-transform ${open ? "rotate-180" : ""}`} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="w-48 rounded-lg border border-[#E5E5E5] bg-white p-1 shadow-md"
      >
        {options.length === 0 && <p className="px-2 py-1.5 text-[11px] text-[#A3A3A3]">{emptyHint}</p>}
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={selected.includes(option.value)}
            onCheckedChange={() => toggle(option.value)}
            onSelect={(event) => event.preventDefault()}
            className="min-h-7 cursor-pointer gap-1.5 rounded px-2 py-1 text-[11px] text-[#404040] pr-6 [&_svg]:size-3"
          >
            {option.dot && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: option.dot }} />}
            <span className="min-w-0 truncate" title={option.label}>{option.label}</span>
          </DropdownMenuCheckboxItem>
        ))}
        {isActive && (
          <>
            <DropdownMenuSeparator className="mx-0 my-1 bg-[#E5E5E5]" />
            <DropdownMenuItem
              onSelect={(event) => { event.preventDefault(); onChange([]); }}
              className="min-h-7 cursor-pointer rounded px-2 text-[11px] text-[#737373]"
            >
              Clear {label.toLowerCase()}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
