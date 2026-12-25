/* eslint-disable react-refresh/only-export-components -- router config file */
/**Role-panel router. Backend remains the authorization authority; guards are UX only.*/

import type { ReactNode } from "react";

import { AuthGuard } from "@/app/guards/AuthGuard";
import { RolePanelGuard } from "@/app/guards/RolePanelGuard";
import { panelForRole, type Panel } from "@/app/guards/panel";
import { EmployeeLayout } from "@/app/layouts/EmployeeLayout";
import { ManagerLayout } from "@/app/layouts/ManagerLayout";
import { OwnerLayout } from "@/app/layouts/OwnerLayout";
import { useAuthStore } from "@/stores/auth";
import type { UserRole } from "@/types/api";
import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";

import {
  AdjustmentsPage,
  AdvancesPage,
  AnalyticsOverviewPage,
  AdvancesAnalyticsPage,
  ApprovalsPage,
  AttendanceAnalyticsPage,
  FinancePage,
  AttendancePage,
  OnlineTrackingPage,
  BranchComparisonPage,
  BranchesPage,
  CompensationAnalyticsPage,
  CompensationDashboardPage,
  DayOffsAnalyticsPage,
  DayOffsPage,
  DepartmentsAnalyticsPage,
  DepartmentsPage,
  EmployeeDetailPage,
  EmployeesPage,
  EmployeeDashboardPage as LegacyEmployeeDashboard,
  FaceEnrollmentPage,
  LoginPage,
  ManagerDashboardPage as LegacyManagerDashboard,
  MyCompensationPage,
  MyDayOffsPage,
  MyAdvancesPage,
  MyTasksPage,
  NotificationsPage,
  OwnerDashboardPage,
  PayrollDetailPage,
  PayrollPage,
  ProductivityAnalyticsPage,
  ProductivityPage,
  ReportsPage,
  SettingsPage,
  ShiftsPage,
  SalaryManagementPage,
  TaskAnalyticsPage,
  TaskDashboardPage,
  TaskDetailPage,
  TaskManagementPage,
  WorkforceAnalyticsPage,
} from "./lazy";
import { Suspended } from "./Suspended";
import { ScheduleAlias } from "./ScheduleAlias";
import { RouteError } from "./RouteError";
import { NotFoundPage } from "./NotFoundPage";
import { ExcusesPage } from "@/features/attendance/pages/ExcusesPage";
import { OwnerAuditLogsPage } from "@/features/owner/pages/OwnerAuditLogsPage";
import { OwnerRecruitmentPage } from "@/features/owner/pages/OwnerRecruitmentPage";
import { ManagerRecruitmentPage } from "@/features/manager/pages/ManagerRecruitmentPage";

function RoleRedirect() {
  const role = useAuthStore((s) => s.user?.role);
  const status = useAuthStore((s) => s.status);
  if (status === "idle" || status === "loading") {
    return (
      <div className="py-10 text-center text-label text-ink-600" role="status">
        Yuklanmoqda…
      </div>
    );
  }
  if (status !== "authenticated") return <Navigate to="/login" replace />;
  return <Navigate to={`/${panelForRole(role)}/dashboard`} replace />;
}

const guarded = (element: ReactNode, roles?: UserRole[]) => (
  <AuthGuard roles={roles}>
    <Suspended>{element}</Suspended>
  </AuthGuard>
);

// Feature routes shared by panels. Each panel only exposes the pages relevant to its role.
const ownerRoutes = [
  { path: "", element: guarded(<OwnerDashboardPage />, ["OWNER"]) },
  { path: "branches", element: guarded(<BranchesPage />, ["OWNER"]) },
  { path: "departments", element: guarded(<DepartmentsPage />, ["OWNER"]) },
  { path: "day-offs", element: guarded(<DayOffsPage />, ["OWNER"]) },
  { path: "advances", element: guarded(<AdvancesPage />, ["OWNER"]) },
  { path: "bonuses", element: guarded(<AdjustmentsPage />, ["OWNER"]) },
  { path: "penalties", element: guarded(<AdjustmentsPage />, ["OWNER"]) },
  { path: "employees", element: guarded(<EmployeesPage />, ["OWNER"]) },
  { path: "employees/:employeeId", element: guarded(<EmployeeDetailPage />, ["OWNER"]) },
  {
    path: "managers",
    element: guarded(<EmployeesPage initialRole="MANAGER" createRole="MANAGER" />, ["OWNER"]),
  },
  { path: "attendance", element: guarded(<AttendanceAnalyticsPage />, ["OWNER"]) },
  { path: "online", element: guarded(<OnlineTrackingPage />, ["OWNER"]) },
  { path: "approvals", element: guarded(<ApprovalsPage />, ["OWNER"]) },
  { path: "shifts", element: guarded(<ShiftsPage />, ["OWNER"]) },
  { path: "schedules", element: guarded(<ScheduleAlias panel="owner" />, ["OWNER"]) },
  { path: "productivity", element: guarded(<ProductivityPage />, ["OWNER"]) },
  { path: "finance", element: guarded(<FinancePage />, ["OWNER"]) },
  { path: "compensation", element: guarded(<CompensationDashboardPage />, ["OWNER"]) },
  { path: "compensation/me", element: guarded(<MyCompensationPage />, ["OWNER"]) },
  { path: "payroll", element: guarded(<PayrollPage />, ["OWNER"]) },
  { path: "compensation/salaries", element: guarded(<SalaryManagementPage />, ["OWNER"]) },
  { path: "compensation/adjustments", element: guarded(<AdjustmentsPage />, ["OWNER"]) },
  { path: "compensation/payroll", element: guarded(<PayrollPage />, ["OWNER"]) },
  {
    path: "compensation/payroll/:periodId",
    element: guarded(<PayrollDetailPage />, ["OWNER"]),
  },
  { path: "tasks", element: guarded(<TaskManagementPage />, ["OWNER"]) },
  { path: "tasks/dashboard", element: guarded(<TaskDashboardPage />, ["OWNER"]) },
  { path: "tasks/:taskId", element: guarded(<TaskDetailPage />, ["OWNER"]) },
  { path: "analytics", element: guarded(<AnalyticsOverviewPage />, ["OWNER"]) },
  { path: "analytics/departments", element: guarded(<DepartmentsAnalyticsPage />, ["OWNER"]) },
  { path: "analytics/day-offs", element: guarded(<DayOffsAnalyticsPage />, ["OWNER"]) },
  { path: "analytics/advances", element: guarded(<AdvancesAnalyticsPage />, ["OWNER"]) },
  { path: "analytics/workforce", element: guarded(<WorkforceAnalyticsPage />, ["OWNER"]) },
  {
    path: "analytics/attendance",
    element: guarded(<AttendanceAnalyticsPage />, ["OWNER"]),
  },
  {
    path: "analytics/productivity",
    element: guarded(<ProductivityAnalyticsPage />, ["OWNER"]),
  },
  { path: "analytics/tasks", element: guarded(<TaskAnalyticsPage />, ["OWNER"]) },
  {
    path: "analytics/compensation",
    element: guarded(<CompensationAnalyticsPage />, ["OWNER"]),
  },
  { path: "analytics/branches", element: guarded(<BranchComparisonPage />, ["OWNER"]) },
  { path: "reports", element: guarded(<ReportsPage />, ["OWNER"]) },
  { path: "notifications", element: guarded(<NotificationsPage />, ["OWNER"]) },
  { path: "audit-logs", element: guarded(<OwnerAuditLogsPage />, ["OWNER"]) },
  { path: "recruitment", element: guarded(<OwnerRecruitmentPage />, ["OWNER"]) },
  { path: "settings", element: guarded(<SettingsPage />, ["OWNER"]) },
];

const managerRoutes = [
  { path: "", element: guarded(<LegacyManagerDashboard />, ["MANAGER"]) },
  { path: "attendance", element: guarded(<AttendancePage />, ["MANAGER"]) },
  { path: "online", element: guarded(<OnlineTrackingPage />, ["MANAGER"]) },
  { path: "approvals", element: guarded(<ApprovalsPage />, ["MANAGER"]) },
  { path: "shifts", element: guarded(<ShiftsPage />, ["MANAGER"]) },
  { path: "schedules", element: guarded(<ScheduleAlias panel="manager" />, ["MANAGER"]) },
  { path: "employees", element: guarded(<EmployeesPage />, ["MANAGER"]) },
  {
    path: "admins",
    element: guarded(<EmployeesPage initialRole="MANAGER" createRole="MANAGER" />, ["MANAGER"]),
  },
  { path: "employees/:employeeId", element: guarded(<EmployeeDetailPage />, ["MANAGER"]) },
  { path: "branches", element: guarded(<BranchesPage />, ["MANAGER"]) },
  { path: "departments", element: guarded(<DepartmentsPage />, ["MANAGER"]) },
  { path: "day-offs", element: guarded(<DayOffsPage />, ["MANAGER"]) },
  { path: "productivity", element: guarded(<ProductivityPage />, ["MANAGER"]) },
  { path: "finance", element: guarded(<FinancePage />, ["MANAGER"]) },
  { path: "compensation", element: guarded(<CompensationDashboardPage />, ["MANAGER"]) },
  { path: "compensation/me", element: guarded(<MyCompensationPage />, ["MANAGER"]) },
  { path: "compensation/salaries", element: guarded(<SalaryManagementPage />, ["MANAGER"]) },
  { path: "payroll", element: guarded(<PayrollPage />, ["MANAGER"]) },
  { path: "bonuses", element: guarded(<AdjustmentsPage />, ["MANAGER"]) },
  { path: "penalties", element: guarded(<AdjustmentsPage />, ["MANAGER"]) },
  { path: "advances", element: guarded(<AdvancesPage />, ["MANAGER"]) },
  { path: "recruitment", element: guarded(<ManagerRecruitmentPage />, ["MANAGER"]) },
  { path: "face", element: guarded(<FaceEnrollmentPage />, ["MANAGER"]) },
  { path: "compensation/adjustments", element: guarded(<AdjustmentsPage />, ["MANAGER"]) },
  { path: "compensation/payroll", element: guarded(<PayrollPage />, ["MANAGER"]) },
  { path: "compensation/payroll/:periodId", element: guarded(<PayrollDetailPage />, ["MANAGER"]) },
  { path: "tasks", element: guarded(<TaskManagementPage />, ["MANAGER"]) },
  { path: "tasks/dashboard", element: guarded(<TaskDashboardPage />, ["MANAGER"]) },
  { path: "tasks/:taskId", element: guarded(<TaskDetailPage />, ["MANAGER"]) },
  { path: "analytics", element: guarded(<AnalyticsOverviewPage />, ["MANAGER"]) },
  { path: "analytics/departments", element: guarded(<DepartmentsAnalyticsPage />, ["MANAGER"]) },
  { path: "analytics/day-offs", element: guarded(<DayOffsAnalyticsPage />, ["MANAGER"]) },
  { path: "analytics/advances", element: guarded(<AdvancesAnalyticsPage />, ["MANAGER"]) },
  { path: "analytics/branches", element: guarded(<BranchComparisonPage />, ["MANAGER"]) },
  { path: "reports", element: guarded(<ReportsPage />, ["MANAGER"]) },
  { path: "notifications", element: guarded(<NotificationsPage />, ["MANAGER"]) },
  { path: "settings", element: guarded(<SettingsPage />, ["MANAGER"]) },
];

const employeeRoutes = [
  { path: "", element: guarded(<LegacyEmployeeDashboard />, ["EMPLOYEE"]) },
  { path: "attendance", element: guarded(<AttendancePage />, ["EMPLOYEE"]) },
  { path: "shifts", element: guarded(<ShiftsPage />, ["EMPLOYEE"]) },
  { path: "tasks", element: guarded(<Navigate to="/employee/tasks/my" replace />, ["EMPLOYEE"]) },
  { path: "day-offs", element: guarded(<MyDayOffsPage />, ["EMPLOYEE"]) },
  { path: "excuses", element: guarded(<ExcusesPage />, ["EMPLOYEE"]) },
  { path: "advances", element: guarded(<MyAdvancesPage />, ["EMPLOYEE"]) },
  { path: "face", element: guarded(<FaceEnrollmentPage />, ["EMPLOYEE"]) },
  { path: "tasks/my", element: guarded(<MyTasksPage />, ["EMPLOYEE"]) },
  { path: "tasks/dashboard", element: guarded(<TaskDashboardPage />, ["EMPLOYEE"]) },
  { path: "tasks/:taskId", element: guarded(<TaskDetailPage />, ["EMPLOYEE"]) },
  { path: "productivity", element: guarded(<ProductivityPage />, ["EMPLOYEE"]) },
  {
    path: "compensation",
    element: guarded(<Navigate to="/employee/compensation/me" replace />, ["EMPLOYEE"]),
  },
  { path: "compensation/me", element: guarded(<MyCompensationPage />, ["EMPLOYEE"]) },
  { path: "branches", element: guarded(<BranchesPage />, ["EMPLOYEE"]) },
  { path: "profile", element: guarded(<SettingsPage />, ["EMPLOYEE"]) },
  { path: "settings", element: guarded(<SettingsPage />, ["EMPLOYEE"]) },
  { path: "notifications", element: guarded(<NotificationsPage />, ["EMPLOYEE"]) },
];

function panelRoutes(panel: Panel, routes: { path: string; element: ReactNode }[]) {
  const Layout =
    panel === "owner" ? OwnerLayout : panel === "manager" ? ManagerLayout : EmployeeLayout;
  return {
    path: `/${panel}`,
    element: (
      <RolePanelGuard panel={panel}>
        <Suspended>{<Layout />}</Suspended>
      </RolePanelGuard>
    ),
    children: [
      ...routes.map((route) => ({
        path: route.path,
        element: <RolePanelGuard panel={panel}>{route.element}</RolePanelGuard>,
      })),
      // `/X/dashboard` alias of the panel root (login target).
      {
        path: "dashboard",
        element: <RolePanelGuard panel={panel}>{routes[0].element}</RolePanelGuard>,
      },
    ],
  };
}

// Backward compatibility: legacy flat routes redirect into the correct role panel.
const legacyRedirects = [
  "attendance",
  "approvals",
  "shifts",
  "employees",
  "employees/:employeeId",
  "branches",
  "productivity",
  "compensation",
  "compensation/salaries",
  "compensation/adjustments",
  "compensation/payroll",
  "compensation/payroll/:periodId",
  "compensation/me",
  "tasks",
  "tasks/my",
  "tasks/dashboard",
  "tasks/:taskId",
  "analytics",
  "analytics/workforce",
  "analytics/attendance",
  "analytics/productivity",
  "analytics/tasks",
  "analytics/compensation",
  "analytics/branches",
  "analytics/departments",
  "analytics/day-offs",
  "analytics/advances",
  "reports",
  "notifications",
  "settings",
].map((path) => ({ path, element: <LegacyRedirect /> }));

function LegacyRedirect() {
  const role = useAuthStore((s) => s.user?.role);
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "idle" || status === "loading") {
    return (
      <div className="py-10 text-center text-label text-ink-600" role="status">
        Yuklanmoqda…
      </div>
    );
  }
  if (status !== "authenticated") return <Navigate to="/login" replace />;
  return <Navigate to={`/${panelForRole(role)}${location.pathname}${location.search}`} replace />;
}

// Every top-level branch gets the app's own error screen: without it React
// Router renders its technical "Unexpected Application Error" page.
export const router = createBrowserRouter(
  [
    {
      path: "/login",
      element: (
        <Suspended>
          <LoginPage />
        </Suspended>
      ),
    },
    { path: "/", element: <RoleRedirect /> },
    panelRoutes("owner", ownerRoutes),
    panelRoutes("manager", managerRoutes),
    panelRoutes("employee", employeeRoutes),
    ...legacyRedirects,
    { path: "*", element: <NotFoundPage /> },
  ].map((route) => ({ errorElement: <RouteError />, ...route })),
);
