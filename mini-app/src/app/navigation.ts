/**Centralized route and navigation definitions.*/

import {
  BarChart3,
  Wallet,
  ListTodo,
  ChartNoAxesCombined,
  Bell,
  CalendarDays,
  CheckCheck,
  ClipboardList,
  Gauge,
  LayoutDashboard,
  ScanFace,
  Settings2,
  Store,
  Users,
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
}

export const navigation: NavItem[] = [
  {
    label: "Bosh sahifa",
    mobileLabel: "Bosh",
    path: "/",
    icon: LayoutDashboard,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
    end: true,
  },
  {
    label: "Davomatim",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: ["EMPLOYEE"],
  },
  {
    label: "Davomat",
    mobileLabel: "Davomat",
    path: "/attendance",
    icon: ClipboardList,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Tasdiqlash",
    path: "/approvals",
    icon: CheckCheck,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Smenalar",
    mobileLabel: "Smena",
    path: "/shifts",
    icon: CalendarDays,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
  },
  { label: "Xodimlar", path: "/employees", icon: Users, roles: ["MANAGER", "OWNER"] },
  {
    label: "Filiallar",
    path: "/branches",
    icon: Store,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
  },
  {
    label: "Unumdorlik",
    path: "/productivity",
    icon: Gauge,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
  },
  { label: "Hisobotlar", path: "/reports", icon: BarChart3, roles: ["MANAGER", "OWNER"] },
  {
    label: "Bildirishnomalar",
    mobileLabel: "Xabar",
    path: "/notifications",
    icon: Bell,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
  },
  {
    label: "Mening maoshim",
    path: "/compensation/me",
    icon: Wallet,
    roles: ["EMPLOYEE"],
  },
  {
    label: "Yuz tekshiruvi",
    path: "/face",
    icon: ScanFace,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
  },
  {
    label: "Maosh boshqaruv",
    path: "/compensation",
    icon: Wallet,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Vazifalarim",
    path: "/tasks/my",
    icon: ListTodo,
    roles: ["EMPLOYEE"],
  },
  {
    label: "Dam olishlarim",
    mobileLabel: "Dam olish",
    path: "/day-offs",
    icon: CalendarDays,
    roles: ["EMPLOYEE"],
  },
  {
    label: "Avanslarim",
    mobileLabel: "Avans",
    path: "/advances",
    icon: Wallet,
    roles: ["EMPLOYEE"],
  },
  {
    label: "Vazifalar",
    path: "/tasks",
    icon: ListTodo,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Vazifa monitoringi",
    path: "/tasks/dashboard",
    icon: ListTodo,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Analitika",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    roles: ["MANAGER", "OWNER"],
  },
  {
    label: "Sozlamalar",
    mobileLabel: "Sozlama",
    path: "/settings",
    icon: Settings2,
    roles: ["EMPLOYEE", "MANAGER", "OWNER"],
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

export const mobileTabPaths = ["/", "/attendance", "/shifts", "/notifications", "/settings"];
