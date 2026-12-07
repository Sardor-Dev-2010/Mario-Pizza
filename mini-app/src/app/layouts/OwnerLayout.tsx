/**Owner-only navigation. Not shared with Manager/Employee panels.*/

import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Settings2,
  Store,
  Users,
  Wallet,
  ListTodo,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

import { useAuthStore } from "@/stores/auth";

const OWNER_ITEMS = [
  { to: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/owner/branches", label: "Filiallar", icon: Store },
  { to: "/owner/employees", label: "Xodimlar", icon: Users },
  { to: "/owner/managers", label: "Menejerlar", icon: Users },
  { to: "/owner/attendance", label: "Davomat", icon: ClipboardList },
  { to: "/owner/schedules", label: "Ish jadvallari", icon: CalendarDays },
  { to: "/owner/payroll", label: "Ish haqi", icon: Wallet },
  { to: "/owner/tasks", label: "Vazifalar", icon: ListTodo },
  { to: "/owner/reports", label: "Hisobotlar", icon: BarChart3 },
  { to: "/owner/settings", label: "Sozlamalar", icon: Settings2 },
];

export function OwnerLayout() {
  const logout = useAuthStore((s) => s.logout);
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-mist md:flex md:min-h-dvh md:flex-col lg:w-[248px]">
        <div className="px-5 py-5">
          <span className="wordmark">MARIO PIZZA</span>
          <p className="mt-1 text-caption text-ink-600">WorkTime · owner</p>
        </div>
        <nav aria-label="Owner menyusi" className="flex-1 space-y-1 px-3">
          {OWNER_ITEMS.map(({ to, label, icon: Icon }) => (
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
        <button
          type="button"
          onClick={() => void logout()}
          className="m-3 flex min-h-11 items-center justify-center gap-2 rounded-btn text-label font-semibold text-red-500 hover:bg-powder"
        >
          <LogOut size={18} /> Chiqish
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-fog bg-white px-4 py-3 md:px-6">
          <span className="wordmark md:hidden">MP</span>
          <span className="text-label text-ink-600">Biznes boshqaruv paneli</span>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-label font-semibold text-indigo md:hidden"
          >
            Chiqish
          </button>
        </header>
        <main
          id="main"
          className="mx-auto w-full max-w-page flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-8"
        >
          <Outlet />
        </main>
        <nav
          aria-label="Owner mobil menyusi"
          className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-fog bg-white px-2 py-2 md:hidden"
        >
          {OWNER_ITEMS.slice(0, 5).map(({ to, label, icon: Icon }) => (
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
