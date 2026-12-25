/**Lazy-loaded route entry components.*/

import { lazy, type ComponentType } from "react";

const RELOAD_KEY = "mpwt.chunk-reload";

/**Lazy import that survives a deploy happening between page load and navigation.
 *
 * A new deployment replaces hashed chunks; an open tab then requests a file that
 * no longer exists and the dynamic import rejects (often as a MIME error when the
 * host answers with index.html). Reload once - the fresh index.html points at
 * chunks that exist - instead of showing a technical error to the user.
 */
function lazyWithRetry<T extends ComponentType>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const module = await factory();
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        // Storage unavailable: nothing to clean up.
      }
      return module;
    } catch (error) {
      let alreadyReloaded = true;
      try {
        alreadyReloaded = sessionStorage.getItem(RELOAD_KEY) === "1";
        if (!alreadyReloaded) sessionStorage.setItem(RELOAD_KEY, "1");
      } catch {
        // Storage unavailable: fall through to the error boundary.
      }
      if (!alreadyReloaded) {
        window.location.reload();
        // Keep Suspense pending while the reload happens.
        return new Promise<never>(() => {});
      }
      throw error;
    }
  });
}

export const LoginPage = lazyWithRetry(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
export const AttendancePage = lazyWithRetry(() =>
  import("@/features/attendance/pages/AttendancePage").then((m) => ({ default: m.AttendancePage })),
);
export const OnlineTrackingPage = lazyWithRetry(() =>
  import("@/features/attendance/pages/OnlineTrackingPage").then((m) => ({
    default: m.OnlineTrackingPage,
  })),
);
export const FinancePage = lazyWithRetry(() =>
  import("@/features/finance/pages/FinancePage").then((m) => ({ default: m.FinancePage })),
);
export const ApprovalsPage = lazyWithRetry(() =>
  import("@/features/attendance/pages/ApprovalsPage").then((m) => ({ default: m.ApprovalsPage })),
);
export const ShiftsPage = lazyWithRetry(() =>
  import("@/features/shifts/pages/ShiftsPage").then((m) => ({ default: m.ShiftsPage })),
);
export const EmployeesPage = lazyWithRetry(() =>
  import("@/features/employees/pages/EmployeesPage").then((m) => ({ default: m.EmployeesPage })),
);
export const EmployeeDetailPage = lazyWithRetry(() =>
  import("@/features/employees/pages/EmployeeDetailPage").then((m) => ({
    default: m.EmployeeDetailPage,
  })),
);
export const BranchesPage = lazyWithRetry(() =>
  import("@/features/branches/pages/BranchesPage").then((m) => ({ default: m.BranchesPage })),
);
export const DepartmentsPage = lazyWithRetry(() =>
  import("@/features/departments/pages/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  })),
);
export const DayOffsPage = lazyWithRetry(() =>
  import("@/features/dayoffs/pages/DayOffsPage").then((m) => ({ default: m.DayOffsPage })),
);
export const MyDayOffsPage = lazyWithRetry(() =>
  import("@/features/dayoffs/pages/MyDayOffsPage").then((m) => ({ default: m.MyDayOffsPage })),
);
export const ProductivityPage = lazyWithRetry(() =>
  import("@/features/productivity/pages/ProductivityPage").then((m) => ({
    default: m.ProductivityPage,
  })),
);
export const ReportsPage = lazyWithRetry(() =>
  import("@/features/reports/pages/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
export const NotificationsPage = lazyWithRetry(() =>
  import("@/features/notifications/pages/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  })),
);
export const SettingsPage = lazyWithRetry(() =>
  import("@/features/settings/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
export const CompensationDashboardPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/CompensationDashboardPage").then((m) => ({
    default: m.CompensationDashboardPage,
  })),
);
export const SalaryManagementPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/SalaryManagementPage").then((m) => ({
    default: m.SalaryManagementPage,
  })),
);
export const AdjustmentsPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/AdjustmentsPage").then((m) => ({
    default: m.AdjustmentsPage,
  })),
);
export const AdvancesPage = lazyWithRetry(() =>
  import("@/features/advances/pages/AdvancesPage").then((m) => ({ default: m.AdvancesPage })),
);
export const MyAdvancesPage = lazyWithRetry(() =>
  import("@/features/advances/pages/MyAdvancesPage").then((m) => ({ default: m.MyAdvancesPage })),
);
export const PayrollPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/PayrollPage").then((m) => ({ default: m.PayrollPage })),
);
export const PayrollDetailPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/PayrollDetailPage").then((m) => ({
    default: m.PayrollDetailPage,
  })),
);
export const MyCompensationPage = lazyWithRetry(() =>
  import("@/features/compensation/pages/MyCompensationPage").then((m) => ({
    default: m.MyCompensationPage,
  })),
);
export const MyTasksPage = lazyWithRetry(() =>
  import("@/features/tasks/pages/MyTasksPage").then((m) => ({ default: m.MyTasksPage })),
);
export const TaskManagementPage = lazyWithRetry(() =>
  import("@/features/tasks/pages/TaskManagementPage").then((m) => ({
    default: m.TaskManagementPage,
  })),
);
export const TaskDashboardPage = lazyWithRetry(() =>
  import("@/features/tasks/pages/TaskDashboardPage").then((m) => ({
    default: m.TaskDashboardPage,
  })),
);
export const TaskDetailPage = lazyWithRetry(() =>
  import("@/features/tasks/pages/TaskDetailPage").then((m) => ({ default: m.TaskDetailPage })),
);
export const AnalyticsOverviewPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/AnalyticsOverviewPage").then((m) => ({
    default: m.AnalyticsOverviewPage,
  })),
);
export const WorkforceAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/WorkforceAnalyticsPage").then((m) => ({
    default: m.WorkforceAnalyticsPage,
  })),
);
export const AttendanceAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/AttendanceAnalyticsPage").then((m) => ({
    default: m.AttendanceAnalyticsPage,
  })),
);
export const ProductivityAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/ProductivityAnalyticsPage").then((m) => ({
    default: m.ProductivityAnalyticsPage,
  })),
);
export const TaskAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/TaskAnalyticsPage").then((m) => ({
    default: m.TaskAnalyticsPage,
  })),
);
export const CompensationAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/CompensationAnalyticsPage").then((m) => ({
    default: m.CompensationAnalyticsPage,
  })),
);
export const BranchComparisonPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/BranchComparisonPage").then((m) => ({
    default: m.BranchComparisonPage,
  })),
);
export const OwnerDashboardPage = lazyWithRetry(() =>
  import("@/features/owner/pages/OwnerDashboardPage").then((m) => ({
    default: m.OwnerDashboardPage,
  })),
);
export const ManagerDashboardPage = lazyWithRetry(() =>
  import("@/features/manager/pages/ManagerDashboardPage").then((m) => ({
    default: m.ManagerDashboardPage,
  })),
);
export const EmployeeDashboardPage = lazyWithRetry(() =>
  import("@/features/employee/pages/EmployeeDashboardPage").then((m) => ({
    default: m.EmployeeDashboardPage,
  })),
);

export const DepartmentsAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/DepartmentsAnalyticsPage").then((m) => ({
    default: m.DepartmentsAnalyticsPage,
  })),
);
export const DayOffsAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/DayOffsAnalyticsPage").then((m) => ({
    default: m.DayOffsAnalyticsPage,
  })),
);
export const AdvancesAnalyticsPage = lazyWithRetry(() =>
  import("@/features/analytics/pages/AdvancesAnalyticsPage").then((m) => ({
    default: m.AdvancesAnalyticsPage,
  })),
);
export const FaceEnrollmentPage = lazyWithRetry(() =>
  import("@/features/faceverification/pages/FaceEnrollmentPage").then((m) => ({
    default: m.FaceEnrollmentPage,
  })),
);
