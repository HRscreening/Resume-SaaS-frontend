import { Briefcase, User, Building2, type LucideIcon } from "lucide-react"
import type { ApplicationFilterKey } from "@/modules/screening/types/searchSchema"

type FilterDropDownOption = {
    label: string;
    value: ApplicationFilterKey;
    icon: LucideIcon;
}

export const FILTER_OPTIONS: FilterDropDownOption[] = [
    { label: "Name", value: "appName", icon: User },
    { label: "Current Role", value: "appCurrentRole", icon: Briefcase },
    { label: "Current Company", value: "appCurrentCompany", icon: Building2 },
]


export function getFilterLabel(value: ApplicationFilterKey): string {
    const option = FILTER_OPTIONS.find((option) => option.value === value);
    return option ? option.label : value;
}

