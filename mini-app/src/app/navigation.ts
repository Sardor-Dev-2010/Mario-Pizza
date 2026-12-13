/**Centralized route and navigation definitions for all three panels.*/

import {
  BarChart3,
  Banknote,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCheck,
  ClipboardList,
  Coins,
  Folders,
  Gauge,
  History,
  LayoutDashboard,
  ListTodo,
  MapPinned,
  ScanFace,
  Settings2,
  Store,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { isOwnerRole, type UserRole } from "@/types/api";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  roles: UserRole[];
  mobileLabel?: string;
  end?: boolean;
  section: NavSection;
}

export type NavSection =
  | "Boshqaruv"
  | "Tashkilot"
  | "Ish vaqti"
  | "Ish haqi va moliya"
  | "Vazifalar"
  | "Analitika va hisobotlar"
  | "Tizim"
  | "Bosh sahifa"
  | "Ish vaqtim"
  | "Mening ishlarim"
  | "Moliya va so‘rovlar"
  | "Profil";

/**Seven product modules for owners/managers; employees use personal sections.*/
export const NAV_SECTION_ORDER: NavSection[] = [
  "Boshqaruv",
  "Tashkilot",
  "Ish vaqti",
  "Ish haqi va moliya",
  "Vazifalar",
  "Analitika va hisobotlar",
  "Tizim",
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
    section: "Boshqaruv",
  },
  {
    label: "Tasdiqlash",
    path: "/approvals",
    icon: CheckCheck,
    roles: MANAGER_AND_OWNER,
    section: "Boshqaruv",
  },
  {
    label: "Audit tarixi",
    path: "/audit-logs",
    icon: History,
    roles: ["OWNER"],
    section: "Boshqaruv",
  },

  // 2 — Xodimlar
  {
    label: "Xodimlar",
    path: "/employees",
    icon: Users,
    roles: MANAGER_AND_OWNER,
    section: "Tashkilot",
  },
  {
    label: "Filiallar",
    path: "/branches",
    icon: Store,
    roles: ALL,
    section: "Tashkilot",
  },
  {
    label: "Bo‘limlar",
    path: "/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Tashkilot",
  },

  // 3 — Davomat
  {
    label: "Davomatim",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: ["EMPLOYEE"],
    section: "Ish vaqti",
  },
  {
    label: "Davomat",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: MANAGER_AND_OWNER,
    section: "Ish vaqti",
  },
  {
    label: "Smenalar",
    mobileLabel: "Smena",
    path: "/shifts",
    icon: CalendarDays,
    roles: ALL,
    section: "Ish vaqti",
  },
  {
    label: "Yuz tekshiruvi",
    path: "/face",
    icon: ScanFace,
    roles: ALL,
    section: "Ish vaqti",
  },

  // 4 — Jamoa
  {
    label: "Analitika",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
  },
  {
    label: "Xodimlar analitikasi",
    path: "/analytics/workforce",
    icon: Users,
    roles: ["OWNER"],
    section: "Analitika va hisobotlar",
  },
  {
    label: "Davomat analitikasi",
    path: "/analytics/attendance",
    icon: ClipboardList,
    roles: ["OWNER"],
    section: "Analitika va hisobotlar",
  },
  {
    label: "Filiallar taqqoslama",
    path: "/analytics/branches",
    icon: Store,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
  },
  {
    label: "Bo‘limlar analitikasi",
    path: "/analytics/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
  },
  {
    label: "Unumdorlik",
    path: "/productivity",
    icon: Gauge,
    roles: ALL,
    section: "Analitika va hisobotlar",
  },
  {
    label: "Unumdorlik analitikasi",
    path: "/analytics/productivity",
    icon: Gauge,
    roles: ["OWNER"],
    section: "Analitika va hisobotlar",
  },
  {
    label: "Hisobotlar",
    path: "/reports",
    icon: BarChart3,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
  },

  // 5 — Oylik: one module entry; its sub-pages live in the in-page tabs.
  {
    label: "Oylik",
    path: "/compensation",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Ish haqi va moliya",
  },

  // 6 — Moliya
  {
    label: "Moliya",
    path: "/finance",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Ish haqi va moliya",
  },
  {
    label: "Avanslar",
    path: "/advances",
    icon: Banknote,
    roles: MANAGER_AND_OWNER,
    section: "Ish haqi va moliya",
  },
  {
    label: "Mening maoshim",
    path: "/compensation/me",
    icon: Wallet,
    roles: ["EMPLOYEE"],
    section: "Ish haqi va moliya",
  },
  {
    label: "Avanslarim",
    mobileLabel: "Avans",
    path: "/advances",
    icon: Banknote,
    roles: ["EMPLOYEE"],
    section: "Ish haqi va moliya",
  },
  {
    label: "Dam olish so‘rovlari",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["OWNER"],
    section: "Tizim",
  },
  {
    label: "Dam olish so‘rovlari",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["MANAGER"],
    section: "Ish haqi va moliya",
  },
  {
    label: "Dam olishlarim",
    mobileLabel: "Dam olish",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["EMPLOYEE"],
    section: "Ish haqi va moliya",
  },
  {
    label: "Avanslar analitikasi",
    path: "/analytics/advances",
    icon: Coins,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
  },
  {
    label: "Dam olish analitikasi",
    path: "/analytics/day-offs",
    icon: CalendarDays,
    roles: MANAGER_AND_OWNER,
    section: "Analitika va hisobotlar",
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
    section: "Tizim",
  },

  // 8 — Xarita
  {
    label: "Onlayn kuzatuv",
    path: "/online",
    icon: MapPinned,
    roles: MANAGER_AND_OWNER,
    section: "Ish vaqti",
  },

  // 9 — Rekruting
  {
    label: "Ishga qabul qilish",
    path: "/recruitment",
    icon: UserPlus,
    roles: MANAGER_AND_OWNER,
    section: "Tashkilot",
  },

  // 10 — Vazifalar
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
  {
    label: "Vazifa analitikasi",
    path: "/analytics/tasks",
    icon: ListTodo,
    roles: ["OWNER"],
    section: "Vazifalar",
  },

  // Employee-only profile entry (mapped into the Ilova group for admins)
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

export function itemsForRole(role: UserRole): NavItem[] {
  return navigation
    .filter((item) => item.roles.includes(role))
    .map((item) => ({ ...item, path: panelPath(role, item.path) }));
}

export interface NavSectionGroup {
  section: NavSection;
  items: NavItem[];
}

/**Employee menu stays grouped by daily use; admins use the ten product modules.*/
const EMPLOYEE_SECTION_ORDER: NavSection[] = [
  "Bosh sahifa",
  "Ish vaqtim",
  "Mening ishlarim",
  "Moliya va so‘rovlar",
  "Profil",
];

const EMPLOYEE_SECTION_BY_PATH: Record<string, NavSection> = {
  "/dashboard": "Bosh sahifa",
  "/attendance": "Ish vaqtim",
  "/shifts": "Ish vaqtim",
  "/branches": "Ish vaqtim",
  "/face": "Ish vaqtim",
  "/tasks/my": "Mening ishlarim",
  "/productivity": "Mening ishlarim",
  "/compensation/me": "Moliya va so‘rovlar",
  "/advances": "Moliya va so‘rovlar",
  "/notifications": "Moliya va so‘rovlar",
  "/day-offs": "Moliya va so‘rovlar",
  "/profile": "Profil",
  "/settings": "Profil",
};

const EMPLOYEE_LABELS: Record<string, string> = {
  "/shifts": "Smenalarim",
  "/compensation/me": "Maoshim",
};

function employeeSections(): NavSectionGroup[] {
  const items = itemsForRole("EMPLOYEE").map((item) => {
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

export function findNavLabel(role: UserRole, pathname: string): string {
  const items = itemsForRole(role);
  const exact = items.find((item) => (item.end ? pathname === item.path : pathname === item.path));
  if (exact) return exact.label;
  const closest = items
    .filter((item) => !item.end && pathname.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return closest?.label ?? "Panel";
}
