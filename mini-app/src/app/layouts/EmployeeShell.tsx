/**Employee panel shell: full-width desktop layout with sidebar, mobile app bar
 * and thumb-reachable bottom navigation on phones. Routes, RBAC and data are
 * unchanged — only the presentation shell belongs here. */

import {
  Bell,
  ClipboardList,
  House,
  ListTodo,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";

import { useAttendanceSummary } from "@/features/attendance/hooks/useAttendance";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/utils/cn";
import { formatDate, initials } from "@/utils/format";

import { MobileNavDrawer } from "./MobileNavDrawer";
import { PanelSidebar } from "./PanelSidebar";

interface Tab {
  label: string;
  to: string;
  match: string;
  icon: LucideIcon;
}

const TABS: Tab[] = [
  { label: "Bosh", to: "/employee/dashboard", match: "/employee/dashboard", icon: House },
  {
    label: "Davomat",
    to: "/employee/attendance",
    match: "/employee/attendance",
    icon: ClipboardList,
  },
  { label: "Vazifalar", to: "/employee/tasks/my", match: "/employee/tasks", icon: ListTodo },
  {
    label: "Maosh",
    to: "/employee/compensation/me",
    match: "/employee/compensation",
    icon: Wallet,
  },
  { label: "Profil", to: "/employee/profile", match: "/employee/profile", icon: UserRound },
];

export function EmployeeShell() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const { data: summary } = useAttendanceSummary();
  const unread = summary?.unread_notifications ?? 0;
  const firstName = user?.full_name?.split(" ")[0] ?? "Xodim";

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-indigo focus:px-4 focus:py-2 focus:text-white"
      >
        Asosiy mazmunga o‘tish
      </a>

      <PanelSidebar role="EMPLOYEE" label="employee" />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-fog bg-white px-4 py-3 md:px-6">
          <div className="mx-auto flex max-w-page items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <MobileNavDrawer role="EMPLOYEE" />
              <span
                aria-hidden="true"
                className="hidden size-10 shrink-0 items-center justify-center rounded-pill bg-mist text-label font-bold text-brand-700 sm:flex"
              >
                {initials(user?.full_name ?? "")}
              </span>
              <div className="min-w-0">
                <p className="hidden text-caption text-ink-600 sm:block">Mario Pizza · WorkTime</p>
                <p className="truncate text-base font-bold text-ink">Salom, {firstName}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-label text-ink-600 lg:block">
                {formatDate(new Date().toISOString())}
              </span>
              <Link
                to="/employee/notifications"
                aria-label={
                  unread > 0
                    ? `Bildirishnomalar, ${unread} ta o‘qilmagan xabar`
                    : "Bildirishnomalar"
                }
                className="relative grid size-11 shrink-0 place-items-center rounded-pill bg-mist text-brand-600 transition-colors duration-150 hover:bg-powder"
              >
                <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
                {unread > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-pill bg-indigo px-1 text-[11px] font-bold leading-5 text-white"
                  >
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-page flex-1 px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-5 md:px-6 md:pb-8"
        >
          <Outlet />
        </main>

        <nav
          aria-label="Asosiy menyu"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-fog bg-white px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 md:hidden"
        >
          {TABS.map((tab) => {
            const active = pathname === tab.match || pathname.startsWith(`${tab.match}/`);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-input px-1 text-caption transition-colors duration-150 active:bg-mist",
                  active ? "font-bold text-brand-600" : "text-ink-600",
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 h-0.5 rounded-pill bg-indigo"
                  />
                )}
                <tab.icon size={22} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
