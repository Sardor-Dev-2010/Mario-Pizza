/**Role-to-panel mapping. Pure helper kept separate so UI files stay fast-refresh friendly.*/

import { isOwnerRole, type UserRole } from "@/types/api";

export type Panel = "owner" | "manager" | "employee";

export function panelForRole(role?: UserRole | null): Panel {
  if (isOwnerRole(role)) return "owner";
  if (role === "MANAGER") return "manager";
  return "employee";
}

export function panelDashboard(role?: UserRole | null): string {
  return `/${panelForRole(role)}/dashboard`;
}
