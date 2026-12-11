/**Centralized route and navigation definitions for all three panels.*/

import {
  BarChart3,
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
  | "Asosiy"
  | "Davomat"
  | "Tashkilot"
  | "Moliya"
  | "Vazifalar"
  | "Analitika"
  | "Hisobotlar"
  | "Tizim"
  | "Ish vaqti"
  | "Mening ishlarim"
  | "So‘rovlar"
  | "Profil";

export const NAV_SECTION_ORDER: NavSection[] = [
  "Asosiy",
  "Davomat",
  "Tashkilot",
  "Moliya",
  "Vazifalar",
  "Analitika",
  "Hisobotlar",
  "Tizim",
];

const MANAGER_AND_OWNER: UserRole[] = ["MANAGER", "OWNER"];

export const navigation: NavItem[] = [
  {
    label: "Bosh sahifa",
    mobileLabel: "Bosh",
    path: "/",
    icon: LayoutDashboard,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    end: true,
    section: "Asosiy",
  },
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
    label: "Onlayn kuzatuv",
    path: "/online",
    icon: MapPinned,
    roles: MANAGER_AND_OWNER,
    section: "Davomat",
  },
  {
    label: "Tasdiqlash",
    path: "/approvals",
    icon: CheckCheck,
    roles: MANAGER_AND_OWNER,
    section: "Davomat",
  },
  {
    label: "Smenalar",
    mobileLabel: "Smena",
    path: "/shifts",
    icon: CalendarDays,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Davomat",
  },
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
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Tashkilot",
  },
  {
    label: "Bo‘limlar",
    path: "/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Tashkilot",
  },
  {
    label: "Ishga qabul qilish",
    path: "/recruitment",
    icon: UserPlus,
    roles: MANAGER_AND_OWNER,
    section: "Tashkilot",
  },
  {
    label: "Mening maoshim",
    path: "/compensation/me",
    icon: Wallet,
    roles: ["EMPLOYEE"],
    section: "Moliya",
  },
  {
    label: "Moliya",
    path: "/finance",
    icon: Wallet,
    roles: MANAGER_AND_OWNER,
    section: "Moliya",
  },
  {
    label: "Avanslarim",
    mobileLabel: "Avans",
    path: "/advances",
    icon: Wallet,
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
    label: "Analitika",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    roles: MANAGER_AND_OWNER,
    section: "Analitika",
  },
  {
    label: "Xodimlar analitikasi",
    path: "/analytics/workforce",
    icon: Users,
    roles: ["OWNER"],
    section: "Analitika",
  },
  {
    label: "Davomat analitikasi",
    path: "/analytics/attendance",
    icon: ClipboardList,
    roles: ["OWNER"],
    section: "Analitika",
  },
  {
    label: "Maosh analitikasi",
    path: "/analytics/compensation",
    icon: Wallet,
    roles: ["OWNER"],
    section: "Analitika",
  },
  {
    label: "Avanslar analitikasi",
    path: "/analytics/advances",
    icon: Coins,
    roles: MANAGER_AND_OWNER,
    section: "Analitika",
  },
  {
    label: "Filiallar taqqoslama",
    path: "/analytics/branches",
    icon: Store,
    roles: MANAGER_AND_OWNER,
    section: "Analitika",
  },
  {
    label: "Vazifa analitikasi",
    path: "/analytics/tasks",
    icon: ListTodo,
    roles: ["OWNER"],
    section: "Analitika",
  },
  {
    label: "Unumdorlik analitikasi",
    path: "/analytics/productivity",
    icon: Gauge,
    roles: ["OWNER"],
    section: "Analitika",
  },
  {
    label: "Bo‘limlar analitikasi",
    path: "/analytics/departments",
    icon: Folders,
    roles: MANAGER_AND_OWNER,
    section: "Analitika",
  },
  {
    label: "Dam olish analitikasi",
    path: "/analytics/day-offs",
    icon: CalendarDays,
    roles: MANAGER_AND_OWNER,
    section: "Analitika",
  },
  {
    label: "Hisobotlar",
    path: "/reports",
    icon: BarChart3,
    roles: MANAGER_AND_OWNER,
    section: "Hisobotlar",
  },
  {
    label: "Audit tarixi",
    path: "/audit-logs",
    icon: History,
    roles: ["OWNER"],
    section: "Hisobotlar",
  },
  {
    label: "Unumdorlik",
    path: "/productivity",
    icon: Gauge,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Tizim",
  },
  {
    label: "Shaxsiy ma’lumotlar",
    path: "/profile",
    icon: UserRound,
    roles: ["EMPLOYEE"],
    section: "Profil",
  },
  {
    label: "Yuz tekshiruvi",
    path: "/face",
    icon: ScanFace,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Tizim",
  },
  {
    label: "Bildirishnomalar",
    mobileLabel: "Xabar",
    path: "/notifications",
    icon: Bell,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Tizim",
  },
  {
    label: "Sozlamalar",
    mobileLabel: "Sozlama",
    path: "/settings",
    icon: Settings2,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    section: "Tizim",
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

/**Employee menu is grouped by daily use, not by the shared admin sections.*/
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
  "/tasks/my": "Mening ishlarim",
  "/productivity": "Mening ishlarim",
  "/compensation/me": "Moliya",
  "/advances": "Moliya",
  "/day-offs": "So‘rovlar",
  "/profile": "Profil",
  "/face": "Profil",
  "/notifications": "Profil",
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
