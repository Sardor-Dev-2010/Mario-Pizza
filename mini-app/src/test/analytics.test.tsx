/**Phase 6 Module 4 — Analytics frontend tests.*/

import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { useAnalyticsFilters } from "@/features/analytics/hooks/useAnalyticsFilters";
import { AnalyticsOverviewPage } from "@/features/analytics/pages/AnalyticsOverviewPage";
import { AttendanceAnalyticsPage } from "@/features/analytics/pages/AttendanceAnalyticsPage";
import { BranchComparisonPage } from "@/features/analytics/pages/BranchComparisonPage";
import { CompensationAnalyticsPage } from "@/features/analytics/pages/CompensationAnalyticsPage";
import { ProductivityAnalyticsPage } from "@/features/analytics/pages/ProductivityAnalyticsPage";
import { TaskAnalyticsPage } from "@/features/analytics/pages/TaskAnalyticsPage";
import { WorkforceAnalyticsPage } from "@/features/analytics/pages/WorkforceAnalyticsPage";
import { branchesApi } from "@/services/api/branches";
import { reportsApi } from "@/services/api/reports";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/reports", () => ({ reportsApi: { attendance: vi.fn() } }));
vi.mock("@/features/analytics/api/analytics.api", () => ({
  analyticsApi: {
    overview: vi.fn(),
    workforce: vi.fn(),
    attendance: vi.fn(),
    productivity: vi.fn(),
    tasks: vi.fn(),
    compensation: vi.fn(),
    branches: vi.fn(),
    employee: vi.fn(),
    trends: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ ...mockUser, role: "MANAGER" });
  vi.mocked(branchesApi.list).mockResolvedValue([
    { id: "b-1", name: "Toshkent", timezone: "Asia/Tashkent", address: "", is_active: true },
  ] as never);
  vi.mocked(analyticsApi.overview).mockResolvedValue({
    employees: 3,
    active_employees: 2,
    attendance_records: 5,
    approval_rate: 80,
    tasks: 4,
    completion_rate: 50,
    overdue_tasks: 1,
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.trends).mockResolvedValue([{ day: "2026-12-05", value: 2 }] as never);
  vi.mocked(analyticsApi.workforce).mockResolvedValue({
    total_employees: 3,
    active_employees: 2,
    inactive_employees: 1,
    active_memberships: 3,
    new_hires: 1,
    by_employment_status: [{ employment_status: "ACTIVE", count: 2 }],
    departures: null,
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.attendance).mockResolvedValue({
    status_rows: [{ status: "CLOSED", count: 4, employees: 2 }],
    approved_check_ins: 4,
    approved_check_outs: 4,
    gps_verified_events: 3,
    approval_rate: 100,
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.tasks).mockResolvedValue({
    status_rows: [{ status: "COMPLETED", count: 2 }],
    completion_rate: 100,
    on_time_rate: 50,
    overdue_tasks: 1,
    average_completion: "3600",
    eligible_definition: "OPEN+...",
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.productivity).mockResolvedValue({
    metric_rows: [
      {
        metric__code: "SCORE",
        metric__name: "Score",
        records: 2,
        employees: 1,
        average_value: "85.00",
        total_value: "170.00",
      },
    ],
    snapshot_count: 1,
    source: "existing",
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.compensation).mockResolvedValue({
    period_status_rows: [{ status: "CLOSED", count: 1 }],
    employees: 2,
    gross: "5000000",
    net: "4900000",
    bonuses: "100000",
    deductions: "200000",
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.branches).mockResolvedValue([
    { branch_id: "b-1", branch_name: "Toshkent", employees: 2, attendance_records: 5, tasks: 4 },
  ] as never);
});

describe("analytics pages", () => {
  it("renders overview KPIs from real API", async () => {
    vi.mocked(reportsApi.attendance).mockResolvedValueOnce({
      date_from: "2026-12-01",
      date_to: "2026-12-06",
      rows: [
        {
          date: "2026-12-05",
          present: 2,
          late: 1,
          absent: 1,
          pending: 0,
          open: 2,
          worked_minutes: 80,
        },
      ],
    });
    renderWithProviders(<AnalyticsOverviewPage />, { route: "/analytics" });
    expect(await screen.findByText("Ochiq smenalar")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Davomat" })).getByText("Rad etilgan"),
    ).toBeInTheDocument();
    expect(await screen.findByText("Jami xodimlar")).toBeInTheDocument();
    expect(screen.getByText("Tasdiqlash foizi")).toBeInTheDocument();
    expect(screen.getByText("Bajarish foizi")).toBeInTheDocument();
    expect(analyticsApi.overview).toHaveBeenCalled();
  });

  it("renders workforce with status table", async () => {
    renderWithProviders(<WorkforceAnalyticsPage />, { route: "/analytics/workforce" });
    expect(await screen.findByText("Jami xodimlar")).toBeInTheDocument();
    expect(screen.getByText("Ishdan chiqqanlar soni: ma’lumot mavjud emas.")).toBeInTheDocument();
  });

  it("renders attendance approval rate", async () => {
    renderWithProviders(<AttendanceAnalyticsPage />, { route: "/analytics/attendance" });
    expect(await screen.findByText("Tasdiqlash foizi")).toBeInTheDocument();
    expect(screen.getByText("Tasdiqlangan kelishlar")).toBeInTheDocument();
  });

  it("renders task rates and eligible definition", async () => {
    renderWithProviders(<TaskAnalyticsPage />, { route: "/analytics/tasks" });
    expect(await screen.findByText("Bajarish foizi")).toBeInTheDocument();
    expect(await screen.findByText(/OPEN/)).toBeInTheDocument();
  });

  it("renders productivity existing results", async () => {
    renderWithProviders(<ProductivityAnalyticsPage />, { route: "/analytics/productivity" });
    expect((await screen.findAllByText("Score")).length).toBeGreaterThan(0);
    expect(screen.getByText("Tarixiy snapshotlar")).toBeInTheDocument();
  });

  it("renders branch comparison", async () => {
    renderWithProviders(<BranchComparisonPage />, { route: "/analytics/branches" });
    expect(await screen.findByText("Toshkent")).toBeInTheDocument();
  });

  it("hides compensation analytics from employees", () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<CompensationAnalyticsPage />, { route: "/analytics/compensation" });
    expect(screen.getByText(/Ruxsat yo‘q/)).toBeInTheDocument();
    // Employee UI gate blocks the page before any analytics request is issued.
    expect(screen.queryByText("Maosh analitikasi")).not.toBeInTheDocument();
  });

  it("shows empty state when no trend data", async () => {
    vi.mocked(reportsApi.attendance).mockResolvedValueOnce({
      date_from: "2026-12-01",
      date_to: "2026-12-06",
      rows: [],
    });
    renderWithProviders(<AnalyticsOverviewPage />, { route: "/analytics" });
    expect(await screen.findByText(/Tendensiya yo‘q/)).toBeInTheDocument();
  });

  it("shows a retry instead of zero counts when the report fails", async () => {
    vi.mocked(reportsApi.attendance).mockRejectedValueOnce(new Error("Offline"));
    renderWithProviders(<AnalyticsOverviewPage />, { route: "/analytics" });
    const attendance = within(await screen.findByRole("region", { name: "Davomat" }));
    expect(await attendance.findByRole("button", { name: "Qaytadan" })).toBeInTheDocument();
    expect(attendance.queryByText("Ochiq smenalar")).not.toBeInTheDocument();
  });
});

describe("analytics URL filters", () => {
  function FilterProbe() {
    useAnalyticsFilters();
    return <output data-testid="search">{useLocation().search}</output>;
  }

  it("keeps branch_id when defaulting missing dates", async () => {
    renderWithProviders(<FilterProbe />, { route: "/analytics?branch_id=b-1" });
    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("branch_id=b-1"));
    expect(screen.getByTestId("search")).toHaveTextContent("date_from=");
  });
});
