/** Manager dashboard KPI coverage against backend-provided aggregates. */

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagerDashboard } from "@/features/dashboard/pages/ManagerDashboard";
import { employeeApi } from "@/features/employees/api/employee.api";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { attendanceApi } from "@/services/api/attendance";
import { api } from "@/services/api/client";
import { reportsApi } from "@/services/api/reports";
import { shiftsApi } from "@/services/api/shifts";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/employees/api/employee.api", () => ({ employeeApi: { list: vi.fn() } }));
vi.mock("@/features/analytics/api/analytics.api", () => ({
  analyticsApi: { tasks: vi.fn(), compensation: vi.fn(), branches: vi.fn() },
}));
vi.mock("@/services/api/attendance", () => ({ attendanceApi: { pendingEvents: vi.fn() } }));
vi.mock("@/services/api/client", () => ({ api: { get: vi.fn() } }));
vi.mock("@/services/api/reports", () => ({ reportsApi: { attendance: vi.fn() } }));
vi.mock("@/services/api/shifts", () => ({ shiftsApi: { list: vi.fn() } }));

function kpi(label: string): HTMLElement {
  const labelNode = screen.getAllByText(label).find((node) => node.closest(".min-w-0") !== null);
  expect(labelNode).toBeDefined();
  const card = labelNode?.closest(".min-w-0");
  expect(card).not.toBeNull();
  return card as HTMLElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "MANAGER" });

  vi.mocked(reportsApi.attendance).mockResolvedValue({
    rows: [{ date: "2026-12-07", present: 3, late: 1, absent: 0, pending: 0, worked_minutes: 480 }],
    date_from: "2026-12-07",
    date_to: "2026-12-07",
  });
  vi.mocked(attendanceApi.pendingEvents).mockResolvedValue([]);
  vi.mocked(employeeApi.list).mockImplementation(
    async (params) =>
      ({
        count: params?.is_active ? 3 : 4,
        next: null,
        previous: null,
        results: [],
      }) as never,
  );
  vi.mocked(analyticsApi.tasks).mockResolvedValue({
    status_rows: [
      { status: "OPEN", count: 2 },
      { status: "COMPLETED", count: 1 },
    ],
    completion_rate: 50,
    on_time_rate: 100,
    overdue_tasks: 1,
    average_completion: null,
    eligible_definition: "test",
    date_from: "2026-12-07",
    date_to: "2026-12-07",
  });
  vi.mocked(analyticsApi.compensation).mockResolvedValue({
    period_status_rows: [],
    employees: 4,
    gross: "1200000.00",
    net: "1000000.00",
    bonuses: "100000.00",
    deductions: "200000.00",
    date_from: "2026-12-01",
    date_to: "2026-12-07",
  });
  vi.mocked(analyticsApi.branches).mockResolvedValue([
    { branch_id: "b-1", branch_name: "Toshkent", employees: 4, attendance_records: 5, tasks: 3 },
  ]);
  vi.mocked(shiftsApi.list).mockResolvedValue({
    count: 2,
    next: null,
    previous: null,
    results: [],
  });
  vi.mocked(api.get).mockResolvedValue({
    count: 1,
    results: [{ id: "a-1", action: "employee.created", created_at: "2026-12-07T09:00:00Z" }],
  });
});

describe("manager dashboard", () => {
  it("renders all required KPIs from real backend aggregates", async () => {
    renderWithProviders(<ManagerDashboard />, { route: "/manager/dashboard" });

    expect((await screen.findAllByText("Bugungi davomat")).length).toBeGreaterThan(0);
    expect(within(kpi("Bugungi davomat")).getByText("3")).toBeInTheDocument();
    expect(within(kpi("Kechikdi")).getByText("1")).toBeInTheDocument();
    expect(within(kpi("Jami xodimlar")).getByText("4")).toBeInTheDocument();
    expect(within(kpi("Faol xodimlar")).getByText("3")).toBeInTheDocument();
    expect(within(kpi("Bugungi vazifalar")).getByText("3")).toBeInTheDocument();
    expect(within(kpi("Bajarilgan vazifalar")).getByText("1")).toBeInTheDocument();
    expect(within(kpi("Muddati o‘tgan vazifalar")).getByText("1")).toBeInTheDocument();
    expect(kpi("Oylik ish haqi").textContent?.replace(/\s/g, " ")).toContain("1 200 000");
    expect(kpi("Sof ish haqi").textContent?.replace(/\s/g, " ")).toContain("1 000 000");
    expect(within(kpi("Faol smenalar")).getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Filiallar bo‘yicha samaradorlik")).toBeInTheDocument();
    expect(screen.getByText("Toshkent")).toBeInTheDocument();
    expect(screen.getByText("Xodim: Yaratildi")).toBeInTheDocument();

    expect(analyticsApi.tasks).toHaveBeenCalled();
  });
});
