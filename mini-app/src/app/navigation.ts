/**Centralized route and navigation definitions for all three panels.*/

import {
  BadgeMinus,
  BadgePlus,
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
  | "Nazorat"
  | "Xodimlar"
  | "Davomat"
  | "Jamoa"
  | "Oylik"
  | "Moliya"
  | "Ilova"
  | "Xarita"
  | "Rekruting"
  | "Vazifalar"
  | "Asosiy"
  | "Ish vaqti"
  | "Mening ishlarim"
  | "So‘rovlar"
  | "Profil";

/**The ten product modules from the CRM walkthrough. Every route stays reachable.*/
export const NAV_SECTION_ORDER: NavSection[] = [
  "Nazorat",
  "Xodimlar",
  "Davomat",
  "Jamoa",
  "Oylik",
  "Moliya",
  "Ilova",
  "Xarita",
  "Rekruting",
  "Vazifalar",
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
  {
    label: "Audit tarixi",
    path: "/audit-logs",
    icon: History,
    roles: ["OWNER"],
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
    label: "Filiallar",
    path: "/branches",
    icon: Store,
    roles: ALL,
    section: "Xodimlar",
  },
  {
    label: "Bo‘limlar",
    path: "/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Xodimlar",
  },

  // 3 — Davomat
  {
    label: "Davomatim",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: ["EMPLOYEE"],
    section: "Davomat",
  },
  {
    label: "Davomat",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: MANAGER_AND_OWNER,
    section: "Davomat",
  },
  {
    label: "Smenalar",
    mobileLabel: "Smena",
    path: "/shifts",
    icon: CalendarDays,
    roles: ALL,
    section: "Davomat",
  },
  {
    label: "Yuz tekshiruvi",
    path: "/face",
    icon: ScanFace,
    roles: ALL,
    section: "Davomat",
  },

  // 4 — Jamoa
  {
    label: "Analitika",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    roles: MANAGER_AND_OWNER,
    section: "Jamoa",
  },
  {
    label: "Xodimlar analitikasi",
    path: "/analytics/workforce",
    icon: Users,
    roles: ["OWNER"],
    section: "Jamoa",
  },
  {
    label: "Davomat analitikasi",
    path: "/analytics/attendance",
    icon: ClipboardList,
    roles: ["OWNER"],
    section: "Jamoa",
  },
  {
    label: "Filiallar taqqoslama",
    path: "/analytics/branches",
    icon: Store,
    roles: MANAGER_AND_OWNER,
    section: "Jamoa",
  },
  {
    label: "Bo‘limlar analitikasi",
    path: "/analytics/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Jamoa",
  },
  {
    label: "Unumdorlik",
    path: "/productivity",
    icon: Gauge,
    roles: ALL,
    section: "Jamoa",
  },
  {
    label: "Unumdorlik analitikasi",
    path: "/analytics/productivity",
    icon: Gauge,
    roles: ["OWNER"],
    section: "Jamoa",
  },
  {
    label: "Hisobotlar",
    path: "/reports",
    icon: BarChart3,
    roles: MANAGER_AND_OWNER,
    section: "Jamoa",
  },

  // 5 — Oylik
  {
    label: "Oylik hisobi",
    path: "/compensation",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Oylik hisoblash",
    path: "/payroll",
    icon: Coins,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Maoshlar",
    path: "/compensation/salaries",
    icon: Banknote,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Bonuslar",
    path: "/bonuses",
    icon: BadgePlus,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Jarimalar",
    path: "/penalties",
    icon: BadgeMinus,
    roles: MANAGER_AND_OWNER,
    section: "Oylik",
  },
  {
    label: "Maosh analitikasi",
    path: "/analytics/compensation",
    icon: Wallet,
    roles: ["OWNER"],
    section: "Oylik",
  },

  // 6 — Moliya
  {
    label: "Moliya",
    path: "/finance",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },
  {
    label: "Avanslar",
    path: "/advances",
    icon: Banknote,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },
  {
    label: "Mening maoshim",
    path: "/compensation/me",
    icon: Wallet,
    roles: ["EMPLOYEE"],
    section: "Moliya",
  },
  {
    label: "Avanslarim",
    mobileLabel: "Avans",
    path: "/advances",
    icon: Banknote,
    roles: ["EMPLOYEE"],
    section: "Moliya",
  },
  {
    label: "Dam olish so‘rovlari",
    path: "/day-offs",
    icon: CalendarDays,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },
  {
    label: "Dam olishlarim",
    mobileLabel: "Dam olish",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["EMPLOYEE"],
    section: "Moliya",
  },
  {
    label: "Avanslar analitikasi",
    path: "/analytics/advances",
    icon: Coins,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },
  {
    label: "Dam olish analitikasi",
    path: "/analytics/day-offs",
    icon: CalendarDays,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },

  // 7 — Ilova
  {
    label: "Bildirishnomalar",
    mobileLabel: "Xabar",
    path: "/notifications",
    icon: Bell,
    roles: ALL,
    section: "Ilova",
  },
  {
    label: "Sozlamalar",
    mobileLabel: "Sozlama",
    path: "/settings",
    icon: Settings2,
    roles: ALL,
    section: "Ilova",
  },

  // 8 — Xarita
  {
    label: "Onlayn kuzatuv",
    path: "/online",
    icon: MapPinned,
    roles: MANAGER_AND_OWNER,
    section: "Xarita",
  },

  // 9 — Rekruting
  {
    label: "Ishga qabul qilish",
    path: "/recruitment",
    icon: UserPlus,
    roles: MANAGER_AND_OWNER,
    section: "Rekruting",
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
  "Asosiy",
  "Ish vaqti",
  "Mening ishlarim",
  "Moliya",
  "So‘rovlar",
  "Profil",
];

const EMPLOYEE_SECTION_BY_PATH: Record<string, NavSection> = {
  "/dashboard": "Asosiy",
  "/attendance": "Ish vaqti",
  "/shifts": "Ish vaqti",
  "/branches": "Ish vaqti",
  "/face": "Ish vaqti",
  "/tasks/my": "Mening ishlarim",
  "/productivity": "Mening ishlarim",
  "/compensation/me": "Moliya",
  "/advances": "Moliya",
  "/notifications": "Moliya",
  "/day-offs": "So‘rovlar",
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
