/**Manager navigation items — isolated module.*/

import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Coins,
  Folders,
  Gift,
  LayoutDashboard,
  ListTodo,
  MinusCircle,
  ScanFace,
  Settings2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

export const MANAGER_NAVIGATION = [
  { to: "/manager/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/manager/employees", label: "Xodimlar", icon: Users },
  { to: "/manager/attendance", label: "Davomat", icon: ClipboardList },
  { to: "/manager/schedules", label: "Ish jadvali", icon: CalendarDays },
  { to: "/manager/tasks", label: "Vazifalar", icon: ListTodo },
  { to: "/manager/payroll", label: "Ish haqi", icon: Wallet },
  { to: "/manager/bonuses", label: "Bonuslar", icon: Gift },
  { to: "/manager/penalties", label: "Jarimalar", icon: MinusCircle },
  { to: "/manager/advances", label: "Avanslar", icon: Coins },
  { to: "/manager/day-offs", label: "Dam olish", icon: CalendarDays },
  { to: "/manager/departments", label: "Bo‘limlar", icon: Folders },
  { to: "/manager/recruitment", label: "Ishga qabul qilish", icon: UserPlus },
  { to: "/manager/face", label: "Yuz tekshiruvi", icon: ScanFace },
  { to: "/manager/reports", label: "Hisobotlar", icon: BarChart3 },
  { to: "/manager/settings", label: "Sozlamalar", icon: Settings2 },
] as const;
