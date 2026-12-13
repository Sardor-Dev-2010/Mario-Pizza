/**Role-aware payroll module tabs. Kept outside the component file for fast refresh.*/

import { panelPath } from "@/app/navigation";
import { isOwnerRole, type UserRole } from "@/types/api";

export interface CompensationTab {
  label: string;
  path: string;
}

/**Managers get no compensation analytics route, so it is hidden for them.*/
export function compensationTabs(role: UserRole): CompensationTab[] {
  const tabs: CompensationTab[] = [
    { label: "Davrlar", path: "/compensation" },
    { label: "Oylik hisoblash", path: "/payroll" },
    { label: "Maoshlar", path: "/compensation/salaries" },
    { label: "Bonuslar", path: "/bonuses" },
    { label: "Jarimalar", path: "/penalties" },
    { label: "Moliya", path: "/finance" },
  ];
  if (isOwnerRole(role)) tabs.push({ label: "Analitika", path: "/analytics/compensation" });
  return tabs.map((tab) => ({ ...tab, path: panelPath(role, tab.path) }));
}
