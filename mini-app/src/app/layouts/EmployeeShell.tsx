/**Employee panel shell: full-width desktop layout with sidebar, mobile app bar
 * and a hamburger drawer on phones. No bottom tab bar: the drawer is the single
 * mobile navigation, same as the owner and manager panels.
 * Routes, RBAC and data are unchanged - only the presentation shell belongs here. */

import { Bell } from "lucide-react";
import { Link, Outlet } from "react-router-dom";

import { useAttendanceSummary } from "@/features/attendance/hooks/useAttendance";
import { useAuthStore } from "@/stores/auth";
import { formatDate, initials } from "@/utils/format";

import { MobileNavDrawer } from "./MobileNavDrawer";
import { PanelSidebar } from "./PanelSidebar";
import "./owner-layout.css";

export function EmployeeShell() {
  const user = useAuthStore((s) => s.user);
  const { data: summary } = useAttendanceSummary();
  const unread = summary?.unread_notifications ?? 0;
  const firstName = user?.full_name?.split(" ")[0] ?? "Xodim";

  return (
    <div data-panel="employee" className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-indigo focus:px-4 focus:py-2 focus:text-white"
      >
        Asosiy mazmunga o‘tish
      </a>

      <PanelSidebar role="EMPLOYEE" label="xodim" />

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
          tabIndex={-1}
          className="mx-auto w-full max-w-page flex-1 px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-5 md:px-6 md:pb-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
