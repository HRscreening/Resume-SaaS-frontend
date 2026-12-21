import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type DropdownGroup<T extends string> = {
  label?: string;
  options: { value: T; label: string }[];
};

export function FilterDropdown<T extends string>({
  label,
  value,
  placeholder,
  groups,
  onChange,
}: {
  label: string;
  value: T;
  placeholder?: string;
  groups: DropdownGroup<T>[];
  onChange: (value: T) => void;
}) {
  const selected = groups.flatMap((group) => group.options).find((option) => option.value === value);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="flex h-7 w-full min-w-0 cursor-pointer items-center justify-between gap-1 rounded border border-[#E5E5E5] bg-white px-1.5 text-left text-[11px] text-[#404040] outline-none hover:bg-[#FAFAFA] focus-visible:border-[#A3A3A3] data-[state=open]:border-[#A3A3A3]" aria-label={label}>
        <span className={`min-w-0 truncate ${selected ? "" : "text-[#737373]"}`}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={11} className="shrink-0 text-[#A3A3A3]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={3} className="z-[60] w-max min-w-[var(--radix-dropdown-menu-trigger-width)] max-w-[min(20rem,calc(100vw-1rem))] rounded-md p-1 shadow-md">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as T)}>
          {groups.map((group, index) => (
            <DropdownMenuGroup key={group.label ?? index}>
              {index > 0 && <DropdownMenuSeparator />}
              {group.label && <DropdownMenuLabel className="text-[10px]">{group.label}</DropdownMenuLabel>}
              {group.options.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value} className="cursor-pointer rounded px-2 py-1 text-[11px] pr-6 [&_svg]:size-3">
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
