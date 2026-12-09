/**Phase 22 analytics pages: truthful KPIs, charts, payroll deduction separation.*/

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { AdvancesAnalyticsPage } from "@/features/analytics/pages/AdvancesAnalyticsPage";
import { DayOffsAnalyticsPage } from "@/features/analytics/pages/DayOffsAnalyticsPage";
import { DepartmentsAnalyticsPage } from "@/features/analytics/pages/DepartmentsAnalyticsPage";
import { branchesApi } from "@/services/api/branches";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/analytics/api/analytics.api", () => ({
  analyticsApi: {
    departments: vi.fn(),
    dayOffs: vi.fn(),
    advances: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));

const DEPARTMENTS = {
  rows: [
    {
      id: "d-1",
      name: "Kechki",
      branch_name: "Markaziy",
      employee_count: 3,
      attendance_records: 12,
      worked_hours: "120.00",
      task_total: 4,
      task_completed: 3,
      task_completion_rate: 75,
    },
  ],
  total_departments: 1,
  total_employees: 3,
  date_from: "2026-12-01",
  date_to: "2026-12-08",
};

const DAY_OFFS = {
  status_rows: [
    { key: "PENDING", count: 2, days: 4, employees: 2 },
    { key: "APPROVED", count: 1, days: 3, employees: 1 },
    { key: "REJECTED", count: 0, days: 0, employees: 0 },
    { key: "CANCELLED", count: 0, days: 0, employees: 0 },
  ],
  type_rows: [
    { key: "REGULAR", count: 2, employees: 2 },
    { key: "PAID_LEAVE", count: 1, employees: 1 },
  ],
  trend: [{ date: "2026-12-05", count: 2 }],
  total_requests: 3,
  total_days: 7,
  approved_days: 3,
  pending_days: 4,
  employee_count: 2,
  date_from: "2026-12-01",
  date_to: "2026-12-08",
};

const ADVANCES = {
  status_rows: [
    { key: "PENDING", count: 1, total: "1000.00", employees: 1 },
    { key: "APPROVED", count: 0, total: "0.00", employees: 0 },
    { key: "REJECTED", count: 0, total: "0.00", employees: 0 },
    { key: "PAID", count: 2, total: "2000.00", employees: 2 },
    { key: "CANCELLED", count: 0, total: "0.00", employees: 0 },
  ],
  branch_rows: [{ key: "Markaziy", count: 3, total: "3000.00" }],
  department_rows: [{ key: "Kechki", count: 2, total: "2000.00" }],
  period_rows: [{ key: "2026-12-01 dan 2026-12-31 gacha", count: 1, total: "750.00" }],
  trend: [{ date: "2026-12-05", count: 3, total: "3000.00" }],
  total_advances: 3,
  total_amount: "3000.00",
  payroll_linked_count: 1,
  payroll_deduction_total: "750.00",
  cash_paid_count: 1,
  cash_paid_total: "1250.00",
  employee_count: 2,
  date_from: "2026-12-01",
  date_to: "2026-12-08",
};

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "MANAGER" }, ["b-1"]);
  vi.mocked(branchesApi.list).mockResolvedValue([] as never);
  vi.mocked(analyticsApi.departments).mockResolvedValue(DEPARTMENTS as never);
  vi.mocked(analyticsApi.dayOffs).mockResolvedValue(DAY_OFFS as never);
  vi.mocked(analyticsApi.advances).mockResolvedValue(ADVANCES as never);
});

describe("phase 22 module analytics", () => {
  it("shows department headcount, attendance, worked hours and task performance", async () => {
    renderWithProviders(<DepartmentsAnalyticsPage />, { route: "/manager/analytics/departments" });
    expect(await screen.findByText("Bo‘limlar analitikasi")).toBeInTheDocument();
    expect(await screen.findAllByText("Kechki")).not.toHaveLength(0);
    expect(screen.getAllByText("120.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3\/4/).length).toBeGreaterThan(0);
    expect(analyticsApi.departments).toHaveBeenCalled();
  });

  it("shows day-off status totals, days, distributions and trend", async () => {
    renderWithProviders(<DayOffsAnalyticsPage />, { route: "/manager/analytics/day-offs" });
    expect(await screen.findByText("Dam olish analitikasi")).toBeInTheDocument();
    expect(await screen.findAllByText("7")).not.toHaveLength(0);
    expect(screen.getAllByText("Tasdiqlangan").length).toBeGreaterThan(0);
    expect(screen.getByText("Dam olish turlari")).toBeInTheDocument();
  });

  it("shows advances totals and never presents cash advances as payroll deductions", async () => {
    renderWithProviders(<AdvancesAnalyticsPage />, { route: "/manager/analytics/advances" });
    expect(await screen.findByText("Avanslar analitikasi")).toBeInTheDocument();
    expect(await screen.findAllByText("750.00")).not.toHaveLength(0);
    expect(screen.getAllByText("1250.00").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Payroll chegirmasi sifatida faqat payroll davri bilan bog‘langan/),
    ).toBeInTheDocument();
    expect(analyticsApi.advances).toHaveBeenCalled();
  });

  it("shows empty state when no data exists", async () => {
    vi.mocked(analyticsApi.dayOffs).mockResolvedValue({
      ...DAY_OFFS,
      total_requests: 0,
    } as never);
    renderWithProviders(<DayOffsAnalyticsPage />, { route: "/manager/analytics/day-offs" });
    expect(await screen.findByText("Ma‘lumot yo‘q")).toBeInTheDocument();
  });

  it("surfaces API errors with retry", async () => {
    vi.mocked(analyticsApi.advances).mockRejectedValue(new Error("boom"));
    renderWithProviders(<AdvancesAnalyticsPage />, { route: "/manager/analytics/advances" });
    expect(await screen.findByRole("button", { name: /Qaytadan/ })).toBeInTheDocument();
  });
});
