/**Manager panel shell: independent sidebar/header around outlet.*/

import { NavLink, Outlet, useLocation } from "react-router-dom";

import { activeNavPath, moduleEntry, navSectionsForRole } from "@/app/navigation";

import { ManagerHeader } from "./ManagerHeader";
import { ModuleTabs } from "./ModuleTabs";

export function ManagerLayout() {
  const { pathname } = useLocation();
  const groups = navSectionsForRole("MANAGER");
  const activePath = activeNavPath(
    pathname,
    groups.flatMap((group) => group.items),
  );
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-mist md:sticky md:top-0 md:flex md:h-dvh md:min-h-dvh md:flex-col md:self-start">
        <div className="px-5 py-5">
          <span className="wordmark">MARIO PIZZA</span>
          <p className="mt-1 text-caption text-ink-600">WorkTime · manager</p>
        </div>
        <nav aria-label="Manager menyusi" className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {groups.map((group) => {
            const entry = moduleEntry("MANAGER", group);
            const isActive = group.items.some((item) => item.path === activePath);
            return (
              <NavLink
                key={group.section}
                to={entry.path}
                title={group.section}
                aria-label={group.section}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold transition-colors ${
                  isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
                }`}
              >
                <entry.icon size={20} strokeWidth={1.75} aria-hidden="true" />
                {group.section}
              </NavLink>
            );
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerHeader />
        <main id="main" className="pb-safe-8 mx-auto w-full max-w-page flex-1 px-4 pt-5 md:px-6">
          <ModuleTabs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
