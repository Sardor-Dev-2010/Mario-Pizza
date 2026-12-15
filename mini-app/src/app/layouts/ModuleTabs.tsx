/**Sibling tabs for the module owning the current page.
 *
 * The admin sidebar carries one entry per module; this strip exposes every route
 * inside that module, so no page becomes unreachable. It sits above the page
 * heading, the same position the payroll hub already used for its own tabs.
 * Employees keep the drawer only — their menu is already short.*/

import { useLayoutEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { itemsForRole, moduleForPath, type NavSection } from "@/app/navigation";
import { compensationTabs } from "@/features/compensation/components/compensationTabs";
import { useAuthStore } from "@/stores/auth";
import type { UserRole } from "@/types/api";
import { cn } from "@/utils/cn";

interface ModuleTab {
  label: string;
  path: string;
}

/**Payroll already owns a richer tab list (payroll, bonuses, penalties, finance)
 * that is not in the sidebar; the module's own sidebar items (compensation hub,
 * advances, day-offs) are appended. itemsForRole already returns panel-prefixed
 * paths, so the extras only need deduping against the base list.*/
function payrollTabs(role: UserRole): ModuleTab[] {
  const base = compensationTabs(role);
  const isAnalytics = (tab: ModuleTab) => tab.path.endsWith("/analytics/compensation");
  const head = base.filter((tab) => !isAnalytics(tab));
  const tail = base.filter(isAnalytics);
  const extras = itemsForRole(role)
    .filter((item) => item.section === "Oylik")
    .map(({ label, path }) => ({ label, path }))
    .filter((tab) => !base.some((known) => known.path === tab.path));
  return [...head, ...extras, ...tail];
}

function tabsFor(role: UserRole, section: NavSection): ModuleTab[] {
  if (section === "Oylik") return payrollTabs(role);
  return itemsForRole(role)
    .filter((item) => item.section === section)
    .map(({ tabLabel, label, path }) => ({ label: tabLabel ?? label, path }));
}

export function ModuleTabs() {
  const role = useAuthStore((state) => state.user?.role);
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const section = role && role !== "EMPLOYEE" ? moduleForPath(role, pathname) : undefined;
  const tabs = role && section ? tabsFor(role, section) : [];
  // Longest matching tab wins, so /analytics/workforce highlights its own tab
  // rather than the module landing page.
  const active = tabs
    .filter((tab) => pathname === tab.path || pathname.startsWith(`${tab.path}/`))
    .reduce<ModuleTab | null>(
      (best, tab) => (!best || tab.path.length > best.path.length ? tab : best),
      null,
    );
  const activePath = active?.path;
  // The strip scrolls sideways on small screens; keep the active tab in view so
  // the current sub-page stays visible instead of hiding off-canvas.
  useLayoutEffect(() => {
    if (!activePath) return;
    const link = navRef.current?.querySelector<HTMLAnchorElement>(`a[href="${activePath}"]`);
    // jsdom has no layout, so scrollIntoView is absent there.
    if (typeof link?.scrollIntoView === "function") {
      link.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [activePath]);

  if (!role || role === "EMPLOYEE") return null;
  if (!section || tabs.length < 2) return null;
  return (
    <nav
      ref={navRef}
      aria-label={`${section} bo‘limlari`}
      className="-mx-4 mb-7 overflow-x-auto border-b border-fog px-4 md:mx-0 md:px-0"
    >
      <ul className="flex min-w-max items-center gap-1">
        {tabs.map((tab) => {
          const isActive = active?.path === tab.path;
          return (
            <li key={tab.path}>
              <NavLink
                to={tab.path}
                // NavLink's own partial match would mark every ancestor path
                // current too, so an explicit "false" suppresses it.
                aria-current={isActive ? "page" : "false"}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center rounded-btn px-3 text-label font-semibold transition-colors duration-150",
                  isActive ? "bg-mist text-indigo" : "text-ink-600 hover:bg-mist hover:text-ink",
                )}
              >
                {tab.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
