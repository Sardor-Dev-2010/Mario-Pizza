/**Role-aware dashboard entry point.*/

import { useAuthStore } from "@/stores/auth";

import { EmployeeDashboard } from "./EmployeeDashboard";
import { ManagerDashboard } from "./ManagerDashboard";

export function DashboardPage() {
  const role = useAuthStore((s) => s.user?.role ?? "EMPLOYEE");
  return role === "EMPLOYEE" ? <EmployeeDashboard /> : <ManagerDashboard />;
}
