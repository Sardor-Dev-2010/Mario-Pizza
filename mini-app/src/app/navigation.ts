/**Centralized route and navigation definitions for all three panels.*/

import {
  BarChart3,
  Banknote,
  Bell,
  Calculator,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCheck,
  ClipboardCheck,
  CircleMinus,
  ClipboardList,
  Coins,
  Folders,
  Gauge,
  Gift,
  History,
  Landmark,
  LayoutDashboard,
  ListTodo,
  MapPinned,
  ScanFace,
  Settings2,
  ShieldCheck,
  Store,
  UserCog,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { isOwnerRole, type UserRole } from "@/types/api";

export interface NavItem {
  label: string;
  /**Shorter copy for the in-module tab strip when the full label is too long there.*/
  tabLabel?: string;
  path: string;
  icon: LucideIcon;
  roles: UserRole[];
  mobileLabel?: string;
  end?: boolean;
  /**Temporarily removed from the sidebar; the route stays reachable by URL. */
  hidden?: boolean;
  /**Temporarily removed only for these roles; other panels keep the entry. */
  hiddenFor?: UserRole[];
  section: NavSection;
}

export type NavSection =
  | "Nazorat"
  | "Xodimlar"
  | "Keldi/ketdi"
  | "Hisobotlar"
  | "Oylik"
  | "Vazifalar"
  | "Tizim"
  | "Asosiy"
  | "Tasdiqlashlar"
  | "Ish vaqtim"
  | "Mening ishlarim"
  | "Moliya va so‘rovlar"
  | "Profil"
  // Reference-derived panel sections (one sidebar entry per section).
  | "Xodimlar ro'yxati"
  | "Menejerlar ro'yxati"
  | "Ruxsatlar"
  | "Arxiv"
  | "Smenalar"
  | "Bo'limlar"
  | "Monitoring"
  | "Jonli kuzatuv"
  | "Filiallar"
  | "Qo'shimcha sozlamalar"
  | "Menejerlar"
  | "Ish smenalari"
  | "Ruxsat so'rovlari"
  | "Lavozimlar"
  | "Xodimlar davomati"
  | "Rekruting"
  | "Sozlamalar";

/**The seven product modules of the reference video. Every module sub-page is a
 * sidebar entry of its own, so navigation never depends on in-page tabs.
 * Employees keep their five personal sections (see EMPLOYEE_SECTION_ORDER).*/
export const NAV_SECTION_ORDER: NavSection[] = [
  // Reference panel sections: ordered so both panels keep their reference order.
  "Asosiy",
  "Xodimlar ro'yxati",
  "Menejerlar ro'yxati",
  "Ruxsatlar",
  "Hisobotlar",
  "Menejerlar",
  "Ish smenalari",
  "Ruxsat so'rovlari",
  "Lavozimlar",
  "Xodimlar davomati",
  "Arxiv",
  "Smenalar",
  "Tasdiqlashlar",
  "Bo'limlar",
  "Monitoring",
  "Jonli kuzatuv",
  "Filiallar",
  "Rekruting",
  "Sozlamalar",
  "Qo'shimcha sozlamalar",
  // Legacy sections kept for the employee panel and module-path resolution.
  "Nazorat",
  "Xodimlar",
  "Keldi/ketdi",
  "Oylik",
  "Vazifalar",
  "Tizim",
  "Ish vaqtim",
  "Mening ishlarim",
  "Moliya va so‘rovlar",
  "Profil",
];

/**Where a collapsed module's sidebar link lands (its hub page).*/
const MODULE_PRIMARY: Record<string, string> = {
  Nazorat: "/",
  Xodimlar: "/employees",
  "Keldi/ketdi": "/attendance",
  Hisobotlar: "/analytics",
  Oylik: "/compensation",
  Vazifalar: "/tasks",
  Tizim: "/settings",
};

/**Routes that belong to a module even when no sidebar entry matches exactly
 * (aliases and detail pages). Longest-prefix nav matching handles the rest.*/
const MODULE_ROUTE_PREFIXES: [string, NavSection][] = [
  ["/payroll", "Oylik"],
  ["/bonuses", "Oylik"],
  ["/penalties", "Oylik"],
  ["/finance", "Oylik"],
  ["/managers", "Xodimlar"],
  ["/schedules", "Keldi/ketdi"],
];

const MANAGER_AND_OWNER: UserRole[] = ["MANAGER", "OWNER"];
const ALL: UserRole[] = ["EMPLOYEE", "MANAGER", "OWNER"];

export const navigation: NavItem[] = [
  // 1 — Nazorat
  {
    label: "Bosh sahifa",
    mobileLabel: "Bosh",
    path: "/",
    icon: LayoutDashboard,
    roles: ALL,
    end: true,
    section: "Nazorat",
  },
  {
    label: "Tasdiqlash",
    path: "/approvals",
    icon: CheckCheck,
    roles: MANAGER_AND_OWNER,
    section: "Nazorat",
  },

  // 2 — Xodimlar
  {
    label: "Xodimlar",
    path: "/employees",
    icon: Users,
    roles: MANAGER_AND_OWNER,
    section: "Xodimlar",
  },
  {
    label: "Menejerlar",
    path: "/managers",
    icon: UserCog,
    roles: ["OWNER"],
    section: "Xodimlar",
  },
  {
    label: "Filiallar",
    path: "/branches",
    icon: Store,
    roles: ALL,
    // Employees work in one branch; hidden from their menu for now.
    hiddenFor: ["EMPLOYEE"],
    section: "Xodimlar",
  },
  {
    label: "Bo‘limlar",
    path: "/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Xodimlar",
  },
  {
    label: "Ishga qabul qilish",
    path: "/recruitment",
    icon: UserPlus,
    roles: MANAGER_AND_OWNER,
    section: "Xodimlar",
  },

  // 3 — Davomat
  {
    label: "Davomat",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: MANAGER_AND_OWNER,
    section: "Keldi/ketdi",
  },
  {
    label: "Smenalar",
    mobileLabel: "Smena",
    path: "/shifts",
    icon: CalendarDays,
    roles: ALL,
    section: "Keldi/ketdi",
  },
  {
    label: "Yuz tekshiruvi",
    path: "/face",
    icon: ScanFace,
    // Face verification belongs to the attendance chain: employees and
    // managers may be checked, but the OWNER is checked by nobody.
    roles: ["MANAGER", "EMPLOYEE"],
    section: "Keldi/ketdi",
  },
  {
    label: "Onlayn kuzatuv",
    path: "/online",
    icon: MapPinned,
    roles: MANAGER_AND_OWNER,
    section: "Keldi/ketdi",
  },

  // 4 — Hisobotlar: every analytics and reporting route lives in one module.
  {
    label: "Analitika",
    tabLabel: "Umumiy",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },
  {
    label: "Xodimlar analitikasi",
    tabLabel: "Xodimlar",
    path: "/analytics/workforce",
    icon: Users,
    roles: ["OWNER"],
    section: "Hisobotlar",
  },
  {
    label: "Davomat analitikasi",
    tabLabel: "Davomat",
    path: "/analytics/attendance",
    icon: ClipboardList,
    roles: ["OWNER"],
    // The OWNER "Davomat" entry already renders this exact page.
    hidden: true,
    section: "Hisobotlar",
  },
  {
    label: "Filiallar taqqoslama",
    tabLabel: "Filiallar",
    path: "/analytics/branches",
    icon: Store,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },
  {
    label: "Bo‘limlar analitikasi",
    tabLabel: "Bo‘limlar",
    path: "/analytics/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },
  {
    label: "Unumdorlik",
    tabLabel: "Unumdorlik",
    path: "/productivity",
    icon: Gauge,
    roles: ALL,
    section: "Hisobotlar",
  },
  {
    label: "Unumdorlik analitikasi",
    tabLabel: "Unumdorlik tahlili",
    path: "/analytics/productivity",
    icon: Gauge,
    roles: ["OWNER"],
    // Overlaps with the operational "Unumdorlik" page; hidden until merged.
    hidden: true,
    section: "Hisobotlar",
  },
  {
    label: "Dam olish analitikasi",
    tabLabel: "Dam olish",
    path: "/analytics/day-offs",
    icon: CalendarDays,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },
  {
    label: "Hisobotlar",
    tabLabel: "Jadval",
    path: "/reports",
    icon: BarChart3,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },

  // 5 — Oylik: the payroll hub and every sub-page as its own sidebar entry.
  {
    label: "Oylik",
    path: "/compensation",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Oylik hisoblash",
    path: "/payroll",
    icon: Calculator,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Maoshlar",
    path: "/compensation/salaries",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Bonuslar",
    path: "/bonuses",
    icon: Gift,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Jarimalar",
    path: "/penalties",
    icon: CircleMinus,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Moliya",
    path: "/finance",
    icon: Landmark,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Mening maoshim",
    path: "/compensation/me",
    icon: Wallet,
    roles: ["EMPLOYEE"],
    section: "Oylik",
  },
  {
    label: "Mening maoshim",
    tabLabel: "Shaxsiy maosh",
    path: "/compensation/me",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Avanslar",
    path: "/advances",
    icon: Banknote,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Avanslarim",
    mobileLabel: "Avans",
    path: "/advances",
    icon: Banknote,
    roles: ["EMPLOYEE"],
    section: "Oylik",
  },
  {
    label: "Dam olish so‘rovlari",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["OWNER", "MANAGER"],
    section: "Oylik",
  },
  {
    label: "Dam olishlarim",
    mobileLabel: "Dam olish",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["EMPLOYEE"],
    section: "Oylik",
  },
  {
    label: "Ruxsat so‘rash",
    path: "/excuses",
    icon: ShieldCheck,
    roles: ["EMPLOYEE"],
    section: "Oylik",
  },
  // Compensation analytics stays with payroll, not with the reporting module.
  {
    label: "Moliya analitikasi",
    path: "/analytics/compensation",
    icon: Coins,
    roles: ["OWNER"],
    section: "Oylik",
  },
  {
    label: "Avanslar analitikasi",
    path: "/analytics/advances",
    icon: Banknote,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },

  {
    label: "Vazifa analitikasi",
    tabLabel: "Vazifalar",
    path: "/analytics/tasks",
    icon: ListTodo,
    roles: ["OWNER"],
    section: "Hisobotlar",
  },

  // 6 — Vazifalar
  {
    label: "Vazifalarim",
    path: "/tasks/my",
    icon: ListTodo,
    roles: ["EMPLOYEE"],
    section: "Vazifalar",
  },
  {
    label: "Vazifalar",
    path: "/tasks",
    icon: ListTodo,
    roles: MANAGER_AND_OWNER,
    section: "Vazifalar",
  },
  {
    label: "Vazifa monitoringi",
    path: "/tasks/dashboard",
    icon: ListTodo,
    roles: MANAGER_AND_OWNER,
    section: "Vazifalar",
  },

  // 7 — Ilova
  {
    label: "Bildirishnomalar",
    mobileLabel: "Xabar",
    path: "/notifications",
    icon: Bell,
    roles: ALL,
    section: "Tizim",
  },
  {
    label: "Sozlamalar",
    mobileLabel: "Sozlama",
    path: "/settings",
    icon: Settings2,
    roles: ALL,
    // Employees use "Profil", which renders the same page.
    hiddenFor: ["EMPLOYEE"],
    section: "Tizim",
  },
  {
    label: "Audit tarixi",
    path: "/audit-logs",
    icon: History,
    roles: ["OWNER"],
    section: "Tizim",
  },

  // Employee-only profile entry
  {
    label: "Shaxsiy ma’lumotlar",
    path: "/profile",
    icon: UserRound,
    roles: ["EMPLOYEE"],
    section: "Profil",
  },
];

export function panelPath(role: UserRole, path: string): string {
  const panel = isOwnerRole(role) ? "owner" : role === "MANAGER" ? "manager" : "employee";
  return path === "/" ? `/${panel}/dashboard` : `/${panel}${path}`;
}

/**The single nav entry that best matches the current path: the longest prefix wins,
 * so /analytics/workforce highlights only "Xodimlar analitikasi", not "Analitika".*/
export function activeNavPath(pathname: string, items: NavItem[]): string | null {
  const matches = items.filter((item) => {
    const base = item.path.endsWith("/") ? item.path.slice(0, -1) : item.path;
    return pathname === base || pathname.startsWith(`${base}/`);
  });
  if (!matches.length) return null;
  return matches.reduce((best, item) => (item.path.length > best.path.length ? item : best)).path;
}

/**
 * Reference-matched panel navigation. Image 1 = OWNER (11 entries, with the
 * home entry the reference shows first), image 2 = MANAGER (13 entries). URLs point to existing modules; no new
 * business pages are introduced. `section` doubles as the flat sidebar label.
 */
const PANEL_NAV: Record<"OWNER" | "MANAGER", NavItem[]> = {
  OWNER: [
    {
      label: "Asosiy",
      path: "/",
      icon: LayoutDashboard,
      roles: ["OWNER"],
      section: "Asosiy",
      end: true,
    },
    {
      label: "Xodimlar ro'yxati",
      path: "/employees",
      icon: Users,
      roles: ["OWNER"],
      section: "Xodimlar ro'yxati",
    },
    {
      label: "Menejerlar ro'yxati",
      path: "/managers",
      icon: UserCog,
      roles: ["OWNER"],
      section: "Menejerlar ro'yxati",
    },
    {
      label: "Ruxsatlar",
      path: "/audit-logs",
      icon: ShieldCheck,
      roles: ["OWNER"],
      section: "Ruxsatlar",
    },
    { label: "Arxiv", path: "/reports", icon: Folders, roles: ["OWNER"], section: "Arxiv" },
    {
      label: "Smenalar",
      path: "/shifts",
      icon: CalendarDays,
      roles: ["OWNER"],
      section: "Smenalar",
    },
    {
      label: "Tasdiqlashlar",
      path: "/approvals",
      icon: ClipboardCheck,
      roles: ["OWNER"],
      section: "Tasdiqlashlar",
    },
    {
      label: "Bo'limlar",
      path: "/departments",
      icon: Folders,
      roles: ["OWNER"],
      section: "Bo'limlar",
    },
    {
      label: "Monitoring",
      path: "/attendance",
      icon: BarChart3,
      roles: ["OWNER"],
      section: "Monitoring",
    },
    {
      label: "Jonli kuzatuv",
      path: "/online",
      icon: MapPinned,
      roles: ["OWNER"],
      section: "Jonli kuzatuv",
    },
    { label: "Filiallar", path: "/branches", icon: Store, roles: ["OWNER"], section: "Filiallar" },
    {
      label: "Qo'shimcha sozlamalar",
      path: "/settings",
      icon: Settings2,
      roles: ["OWNER"],
      section: "Qo'shimcha sozlamalar",
    },
  ],
  MANAGER: [
    {
      label: "Asosiy",
      path: "/",
      icon: LayoutDashboard,
      roles: ["MANAGER"],
      section: "Asosiy",
      end: true,
    },
    {
      label: "Xodimlar ro'yxati",
      path: "/employees",
      icon: Users,
      roles: ["MANAGER"],
      section: "Xodimlar ro'yxati",
    },
    {
      label: "Hisobotlar",
      path: "/reports",
      icon: BarChart3,
      roles: ["MANAGER"],
      section: "Hisobotlar",
    },
    {
      label: "Menejerlar",
      path: "/admins",
      icon: UserCog,
      roles: ["MANAGER"],
      section: "Menejerlar",
    },
    {
      label: "Ish smenalari",
      path: "/shifts",
      icon: CalendarDays,
      roles: ["MANAGER"],
      section: "Ish smenalari",
    },
    {
      label: "Ruxsat so'rovlari",
      path: "/day-offs",
      icon: CheckCheck,
      roles: ["MANAGER"],
      section: "Ruxsat so'rovlari",
    },
    {
      label: "Lavozimlar",
      path: "/departments",
      icon: Folders,
      roles: ["MANAGER"],
      section: "Lavozimlar",
    },
    {
      label: "Xodimlar davomati",
      path: "/attendance",
      icon: ClipboardList,
      roles: ["MANAGER"],
      section: "Xodimlar davomati",
    },
    {
      label: "Tasdiqlashlar",
      path: "/approvals",
      icon: ClipboardCheck,
      roles: ["MANAGER"],
      section: "Tasdiqlashlar",
    },
    { label: "Arxiv", path: "/analytics", icon: History, roles: ["MANAGER"], section: "Arxiv" },
    {
      label: "Monitoring",
      path: "/online",
      icon: Gauge,
      roles: ["MANAGER"],
      section: "Monitoring",
    },
    {
      label: "Filiallar",
      path: "/branches",
      icon: Store,
      roles: ["MANAGER"],
      section: "Filiallar",
    },
    {
      label: "Rekruting",
      path: "/recruitment",
      icon: UserPlus,
      roles: ["MANAGER"],
      section: "Rekruting",
    },
    {
      label: "Sozlamalar",
      path: "/settings",
      icon: Settings2,
      roles: ["MANAGER"],
      section: "Sozlamalar",
    },
  ],
};

export function itemsForRole(role: UserRole): NavItem[] {
  if (role === "OWNER" || role === "MANAGER") {
    return PANEL_NAV[role].map((item) => ({ ...item, path: panelPath(role, item.path) }));
  }
  return navigation
    .filter(
      (item) => item.roles.includes(role) && !item.hidden && !(item.hiddenFor ?? []).includes(role),
    )
    .map((item) => ({ ...item, path: panelPath(role, item.path) }));
}

export interface NavSectionGroup {
  section: NavSection;
  items: NavItem[];
}

/**Employee menu stays grouped by daily use; admins use the seven product modules.*/
const EMPLOYEE_SECTION_ORDER: NavSection[] = [
  "Asosiy",
  "Ish vaqtim",
  "Mening ishlarim",
  "Moliya va so‘rovlar",
  "Profil",
];

const EMPLOYEE_SECTION_BY_PATH: Record<string, NavSection> = {
  "/dashboard": "Asosiy",
  "/attendance": "Ish vaqtim",
  "/shifts": "Ish vaqtim",
  "/face": "Ish vaqtim",
  "/tasks/my": "Mening ishlarim",
  "/compensation/me": "Moliya va so‘rovlar",
  "/advances": "Moliya va so‘rovlar",
  "/day-offs": "Moliya va so‘rovlar",
  "/excuses": "Moliya va so‘rovlar",
  "/notifications": "Moliya va so‘rovlar",
  "/profile": "Profil",
};

const EMPLOYEE_LABELS: Record<string, string> = {
  "/shifts": "Smenalarim",
  "/compensation/me": "Maoshim",
};

function employeeSections(): NavSectionGroup[] {
  const items = itemsForRole("EMPLOYEE")
    .filter((item) => EMPLOYEE_SECTION_BY_PATH[item.path.replace("/employee", "")])
    .map((item) => {
      const suffix = item.path.replace("/employee", "");
      return {
        ...item,
        section: EMPLOYEE_SECTION_BY_PATH[suffix] ?? item.section,
        label: EMPLOYEE_LABELS[suffix] ?? item.label,
      };
    });
  return EMPLOYEE_SECTION_ORDER.map((section) => ({
    section,
    items: items.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);
}

export function navSectionsForRole(role: UserRole): NavSectionGroup[] {
  if (role === "EMPLOYEE") return employeeSections();
  const items = itemsForRole(role);
  return NAV_SECTION_ORDER.map((section) => ({
    section,
    items: items.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);
}

function panelOf(role: UserRole): string {
  return isOwnerRole(role) ? "owner" : role === "MANAGER" ? "manager" : "employee";
}

/**The module owning the current page, or null outside the panel's own routes.
 * Module sub-routes that are not navigation items are mapped explicitly, then the
 * longest-prefix nav match decides for everything else.*/
export function moduleForPath(role: UserRole, pathname: string): NavSection | null {
  const panel = panelOf(role);
  const suffix = pathname === `/${panel}` ? "/" : pathname.replace(`/${panel}`, "");
  if (suffix === "/") {
    // Panel root resolves to whichever module claims "/" as its landing route.
    const root = Object.entries(MODULE_PRIMARY).find(([, primary]) => primary === "/");
    return (root?.[0] as NavSection) ?? null;
  }
  const override = MODULE_ROUTE_PREFIXES.find(
    ([prefix]) => suffix === prefix || suffix.startsWith(`${prefix}/`),
  );
  if (override) return override[1];
  const items = itemsForRole(role);
  const active = activeNavPath(pathname, items);
  return items.find((item) => item.path === active)?.section ?? null;
}

/**The link a collapsed module shows in the sidebar: the module's landing route.*/
export function moduleEntry(role: UserRole, group: NavSectionGroup): NavItem {
  const primary = panelPath(role, MODULE_PRIMARY[group.section] ?? "/");
  return group.items.find((item) => item.path === primary) ?? group.items[0];
}

export function findNavLabel(role: UserRole, pathname: string): string {
  const items = itemsForRole(role);
  const exact = items.find((item) => (item.end ? pathname === item.path : pathname === item.path));
  if (exact) return exact.label;
  const closest = items
    .filter((item) => !item.end && pathname.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  if (closest) return closest.label;
  // Panel navigation is a curated subset (payroll, finance, bonuses… are not
  // entries there). Fall back to the full catalog by panel-relative path so the
  // header never shows the generic "Panel".
  const panel = panelOf(role);
  const suffix = pathname === `/${panel}` ? "/" : pathname.replace(`/${panel}`, "");
  const catalog = navigation
    .filter((item) => item.roles.includes(role))
    .filter((item) => suffix === item.path || suffix.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return catalog?.label ?? "Panel";
}
