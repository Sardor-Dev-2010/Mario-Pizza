/**One payroll module with internal tabs: fewer sidebar entries, every route preserved.*/

import { NavLink } from "react-router-dom";

import { useAuthStore } from "@/stores/auth";
import { cn } from "@/utils/cn";

import { compensationTabs } from "./compensationTabs";

export function CompensationTabs() {
  const role = useAuthStore((state) => state.user?.role);
  if (!role || role === "EMPLOYEE") return null;
  const tabs = compensationTabs(role);
  return (
    <nav
      aria-label="Oylik bo‘limlari"
      className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b border-fog pb-2"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          end={tab.path.endsWith("/compensation")}
          className={({ isActive }) =>
            cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-btn px-3 text-label font-semibold transition-colors duration-150",
              isActive ? "bg-mist text-indigo" : "text-ink-600 hover:bg-mist hover:text-ink",
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
