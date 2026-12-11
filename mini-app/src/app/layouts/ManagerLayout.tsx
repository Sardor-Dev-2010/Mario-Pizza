/**Manager panel shell: independent sidebar/header around outlet.*/

import { NavLink, Outlet } from "react-router-dom";

import { navSectionsForRole } from "@/app/navigation";

import { ManagerHeader } from "./ManagerHeader";

export function ManagerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-mist md:flex md:h-dvh md:min-h-dvh md:flex-col">
        <div className="px-5 py-5">
          <span className="wordmark">MARIO PIZZA</span>
          <p className="mt-1 text-caption text-ink-600">WorkTime · manager</p>
        </div>
        <nav aria-label="Manager menyusi" className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {navSectionsForRole("MANAGER").map((group) => (
            <div key={group.section} className="pt-2">
              <p className="px-3 pb-1 text-caption font-semibold text-ink-600">{group.section}</p>
              <div className="space-y-1">
                {group.items.map(({ path, label, icon: Icon }) => (
                  <NavLink
                    key={`${group.section}-${path}-${label}`}
                    to={path}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold transition-colors ${
                        isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
                      }`
                    }
                  >
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" /> {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerHeader />
        <main id="main" className="mx-auto w-full max-w-page flex-1 px-4 pb-8 pt-5 md:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
