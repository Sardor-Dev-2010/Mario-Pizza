/**Owner navigation items — isolated from other panels.*/

import {
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardList,
  Coins,
  Folders,
  History,
  LayoutDashboard,
  ListTodo,
  Settings2,
  Store,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

export const OWNER_NAVIGATION = [
  { to: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/owner/branches", label: "Filiallar", icon: Store },
  { to: "/owner/employees", label: "Xodimlar", icon: Users },
  { to: "/owner/managers", label: "Menejerlar", icon: Users },
  { to: "/owner/attendance", label: "Davomat", icon: ClipboardList },
  { to: "/owner/schedules", label: "Ish jadvali", icon: CalendarDays },
  { to: "/owner/payroll", label: "Ish haqi", icon: Wallet },
  { to: "/owner/tasks", label: "Vazifalar", icon: ListTodo },
  { to: "/owner/recruitment", label: "Ishga qabul qilish", icon: UserPlus },
  { to: "/owner/departments", label: "Bo‘limlar", icon: Folders },
  { to: "/owner/day-offs", label: "Dam olish", icon: CalendarDays },
  { to: "/owner/advances", label: "Avanslar", icon: Coins },
  { to: "/owner/reports", label: "Hisobotlar", icon: BarChart3 },
  { to: "/owner/audit-logs", label: "Audit tarixi", icon: History },
  { to: "/owner/notifications", label: "Bildirishnomalar", icon: Bell },
  { to: "/owner/settings", label: "Sozlamalar", icon: Settings2 },
] as const;
