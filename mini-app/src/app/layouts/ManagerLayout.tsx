/**Manager panel shell: independent sidebar/header around outlet.*/

import { NavLink, Outlet } from "react-router-dom";

import { MANAGER_NAVIGATION } from "@/app/navigation/manager";

import { ManagerHeader } from "./ManagerHeader";

export function ManagerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-mist md:flex md:min-h-dvh md:flex-col">
        <div className="px-5 py-5">
          <span className="wordmark">MARIO PIZZA</span>
          <p className="mt-1 text-caption text-ink-600">WorkTime · manager</p>
        </div>
        <nav aria-label="Manager menyusi" className="flex-1 space-y-1 overflow-y-auto px-3">
          {MANAGER_NAVIGATION.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold transition-colors ${
                  isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
                }`
              }
            >
              <Icon size={20} strokeWidth={1.75} /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerHeader />
        <main
          id="main"
          className="mx-auto w-full max-w-page flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-8"
        >
          <Outlet />
        </main>
        <nav
          aria-label="Manager mobil menyusi"
          className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-fog bg-white px-2 py-2 md:hidden"
        >
          {MANAGER_NAVIGATION.slice(0, 5).map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-11 min-w-11 flex-col items-center justify-center text-caption ${isActive ? "text-indigo" : "text-ink-600"}`
              }
            >
              <Icon size={20} strokeWidth={1.75} /> {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
