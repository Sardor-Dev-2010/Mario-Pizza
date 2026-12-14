/**Owner-only sidebar: 248px on desktop, 72px icon rail on tablet (DESIGN.md §4).
 * One entry per product module — the routes inside a module are the ModuleTabs.*/

import { LogOut } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

import { activeNavPath, moduleEntry, navSectionsForRole } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";

export function OwnerSidebar() {
  const logout = useAuthStore((s) => s.logout);
  const { pathname } = useLocation();
  const groups = navSectionsForRole("OWNER");
  const activePath = activeNavPath(
    pathname,
    groups.flatMap((group) => group.items),
  );
  return (
    <aside className="hidden w-[72px] shrink-0 border-r border-fog bg-mist md:sticky md:top-0 md:flex md:h-dvh md:min-h-dvh md:flex-col md:self-start lg:w-[248px]">
      <div className="px-3 py-5 lg:px-5">
        <span className="wordmark hidden lg:inline">MARIO PIZZA</span>
        <span className="wordmark lg:hidden" aria-label="Mario Pizza">
          MP
        </span>
        <p className="mt-1 hidden text-caption text-ink-600 lg:block">WorkTime · owner</p>
      </div>
      <nav
        aria-label="Owner menyusi"
        className="flex-1 space-y-1 overflow-y-auto px-2 pb-3 lg:px-3"
      >
        {groups.map((group) => {
          const entry = moduleEntry("OWNER", group);
          const isActive = group.items.some((item) => item.path === activePath);
          return (
            <NavLink
              key={group.section}
              to={entry.path}
              title={group.section}
              aria-label={group.section}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center gap-3 rounded-input px-2 text-label font-semibold lg:justify-start lg:px-3 ${
                isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
              }`}
            >
              <entry.icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden lg:inline">{group.section}</span>
            </NavLink>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={() => void logout()}
        aria-label="Chiqish"
        title="Chiqish"
        className="m-3 flex min-h-11 items-center justify-center gap-2 rounded-btn text-label font-semibold text-ink hover:bg-powder"
      >
        <LogOut size={18} aria-hidden="true" />
        <span className="hidden lg:inline">Chiqish</span>
      </button>
    </aside>
  );
}
