/**Owner panel shell: isolated sidebar + header around the outlet.*/

import { NavLink, Outlet } from "react-router-dom";

import { OWNER_NAVIGATION } from "@/app/navigation/owner";

import { OwnerHeader } from "./OwnerHeader";
import { OwnerSidebar } from "./OwnerSidebar";

export function OwnerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <OwnerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OwnerHeader />
        <main
          id="main"
          className="mx-auto w-full max-w-page flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-8"
        >
          <Outlet />
        </main>
        <nav
          aria-label="Owner mobil menyusi"
          className="fixed inset-x-0 bottom-0 z-20 flex justify-around overflow-x-auto border-t border-fog bg-white px-2 py-2 md:hidden"
        >
          {OWNER_NAVIGATION.slice(0, 5).map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-11 min-w-11 flex-col items-center justify-center text-caption ${
                  isActive ? "text-indigo" : "text-ink-600"
                }`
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
