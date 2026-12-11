/**Lazy-loaded route entry components.*/

import { lazy } from "react";

export const LoginPage = lazy(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
export const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
export const AttendancePage = lazy(() =>
  import("@/features/attendance/pages/AttendancePage").then((m) => ({ default: m.AttendancePage })),
);
export const OnlineTrackingPage = lazy(() =>
  import("@/features/attendance/pages/OnlineTrackingPage").then((m) => ({
    default: m.OnlineTrackingPage,
  })),
);
export const FinancePage = lazy(() =>
  import("@/features/finance/pages/FinancePage").then((m) => ({ default: m.FinancePage })),
);
export const ApprovalsPage = lazy(() =>
  import("@/features/attendance/pages/ApprovalsPage").then((m) => ({ default: m.ApprovalsPage })),
);
export const ShiftsPage = lazy(() =>
  import("@/features/shifts/pages/ShiftsPage").then((m) => ({ default: m.ShiftsPage })),
);
export const EmployeesPage = lazy(() =>
  import("@/features/employees/pages/EmployeesPage").then((m) => ({ default: m.EmployeesPage })),
);
export const EmployeeDetailPage = lazy(() =>
  import("@/features/employees/pages/EmployeeDetailPage").then((m) => ({
    default: m.EmployeeDetailPage,
  })),
);
export const BranchesPage = lazy(() =>
  import("@/features/branches/pages/BranchesPage").then((m) => ({ default: m.BranchesPage })),
);
export const DepartmentsPage = lazy(() =>
  import("@/features/departments/pages/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  })),
);
export const DayOffsPage = lazy(() =>
  import("@/features/dayoffs/pages/DayOffsPage").then((m) => ({ default: m.DayOffsPage })),
);
export const MyDayOffsPage = lazy(() =>
  import("@/features/dayoffs/pages/MyDayOffsPage").then((m) => ({ default: m.MyDayOffsPage })),
);
export const ProductivityPage = lazy(() =>
  import("@/features/productivity/pages/ProductivityPage").then((m) => ({
    default: m.ProductivityPage,
  })),
);
export const ReportsPage = lazy(() =>
  import("@/features/reports/pages/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
export const NotificationsPage = lazy(() =>
  import("@/features/notifications/pages/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  })),
);
export const SettingsPage = lazy(() =>
  import("@/features/settings/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
export const CompensationDashboardPage = lazy(() =>
  import("@/features/compensation/pages/CompensationDashboardPage").then((m) => ({
    default: m.CompensationDashboardPage,
  })),
);
export const SalaryManagementPage = lazy(() =>
  import("@/features/compensation/pages/SalaryManagementPage").then((m) => ({
    default: m.SalaryManagementPage,
  })),
);
export const AdjustmentsPage = lazy(() =>
  import("@/features/compensation/pages/AdjustmentsPage").then((m) => ({
    default: m.AdjustmentsPage,
  })),
);
export const AdvancesPage = lazy(() =>
  import("@/features/advances/pages/AdvancesPage").then((m) => ({ default: m.AdvancesPage })),
);
export const MyAdvancesPage = lazy(() =>
  import("@/features/advances/pages/MyAdvancesPage").then((m) => ({ default: m.MyAdvancesPage })),
);
export const PayrollPage = lazy(() =>
  import("@/features/compensation/pages/PayrollPage").then((m) => ({ default: m.PayrollPage })),
);
export const PayrollDetailPage = lazy(() =>
  import("@/features/compensation/pages/PayrollDetailPage").then((m) => ({
    default: m.PayrollDetailPage,
  })),
);
export const MyCompensationPage = lazy(() =>
  import("@/features/compensation/pages/MyCompensationPage").then((m) => ({
    default: m.MyCompensationPage,
  })),
);
export const MyTasksPage = lazy(() =>
  import("@/features/tasks/pages/MyTasksPage").then((m) => ({ default: m.MyTasksPage })),
);
export const TaskManagementPage = lazy(() =>
  import("@/features/tasks/pages/TaskManagementPage").then((m) => ({
    default: m.TaskManagementPage,
  })),
);
export const TaskDashboardPage = lazy(() =>
  import("@/features/tasks/pages/TaskDashboardPage").then((m) => ({
    default: m.TaskDashboardPage,
  })),
);
export const TaskDetailPage = lazy(() =>
  import("@/features/tasks/pages/TaskDetailPage").then((m) => ({ default: m.TaskDetailPage })),
);
export const AnalyticsOverviewPage = lazy(() =>
  import("@/features/analytics/pages/AnalyticsOverviewPage").then((m) => ({
    default: m.AnalyticsOverviewPage,
  })),
);
export const WorkforceAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/WorkforceAnalyticsPage").then((m) => ({
    default: m.WorkforceAnalyticsPage,
  })),
);
export const AttendanceAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/AttendanceAnalyticsPage").then((m) => ({
    default: m.AttendanceAnalyticsPage,
  })),
);
export const ProductivityAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/ProductivityAnalyticsPage").then((m) => ({
    default: m.ProductivityAnalyticsPage,
  })),
);
export const TaskAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/TaskAnalyticsPage").then((m) => ({
    default: m.TaskAnalyticsPage,
  })),
);
export const CompensationAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/CompensationAnalyticsPage").then((m) => ({
    default: m.CompensationAnalyticsPage,
  })),
);
export const BranchComparisonPage = lazy(() =>
  import("@/features/analytics/pages/BranchComparisonPage").then((m) => ({
    default: m.BranchComparisonPage,
  })),
);
export const OwnerDashboardPage = lazy(() =>
  import("@/features/owner/pages/OwnerDashboardPage").then((m) => ({
    default: m.OwnerDashboardPage,
  })),
);
export const ManagerDashboardPage = lazy(() =>
  import("@/features/manager/pages/ManagerDashboardPage").then((m) => ({
    default: m.ManagerDashboardPage,
  })),
);
export const EmployeeDashboardPage = lazy(() =>
  import("@/features/employee/pages/EmployeeDashboardPage").then((m) => ({
    default: m.EmployeeDashboardPage,
  })),
);

export const DepartmentsAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/DepartmentsAnalyticsPage").then((m) => ({
    default: m.DepartmentsAnalyticsPage,
  })),
);
export const DayOffsAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/DayOffsAnalyticsPage").then((m) => ({
    default: m.DayOffsAnalyticsPage,
  })),
);
export const AdvancesAnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/AdvancesAnalyticsPage").then((m) => ({
    default: m.AdvancesAnalyticsPage,
  })),
);
export const FaceEnrollmentPage = lazy(() =>
  import("@/features/faceverification/pages/FaceEnrollmentPage").then((m) => ({
    default: m.FaceEnrollmentPage,
  })),
);
