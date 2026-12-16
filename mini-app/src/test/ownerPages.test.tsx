/**Phase 2 OWNER pages: dashboard view switching and audit pagination.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { employeeApi } from "@/features/employees/api/employee.api";
import { OwnerAuditLogsPage } from "@/features/owner/pages/OwnerAuditLogsPage";
import { OwnerDashboardPage } from "@/features/owner/pages/OwnerDashboardPage";
import { branchesApi } from "@/services/api/branches";
import { api } from "@/services/api/client";
import { reportsApi } from "@/services/api/reports";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/analytics/components/TodayAttendance", () => ({
  TodayAttendance: () => <div>BUGUNGI-DAVOMAT</div>,
}));
vi.mock("@/features/analytics/components/EmployeeStatistics", () => ({
  EmployeeStatistics: () => <div>XODIM-STATISTIKASI</div>,
}));
vi.mock("@/features/analytics/api/analytics.api", () => ({
  analyticsApi: {
    overview: vi.fn(),
    workforce: vi.fn(),
    compensation: vi.fn(),
    tasks: vi.fn(),
  },
}));
vi.mock("@/features/employees/api/employee.api", () => ({ employeeApi: { list: vi.fn() } }));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));
vi.mock("@/services/api/reports", () => ({ reportsApi: { teamDay: vi.fn() } }));
vi.mock("@/services/api/client", () => ({ api: { get: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  vi.mocked(analyticsApi.overview).mockResolvedValue({
    employees: 10,
    active_employees: 8,
    approval_rate: 90,
    overdue_tasks: 2,
  } as never);
  vi.mocked(analyticsApi.workforce).mockResolvedValue({ new_hires: 1 } as never);
  vi.mocked(analyticsApi.compensation).mockResolvedValue({
    gross: "1000",
    net: "900",
    bonuses: "50",
    deductions: "10",
  } as never);
  vi.mocked(analyticsApi.tasks).mockResolvedValue({ completion_rate: 75 } as never);
  vi.mocked(employeeApi.list).mockResolvedValue({ count: 3 } as never);
  vi.mocked(branchesApi.list).mockResolvedValue([
    { id: "b-1", name: "Markaziy", is_active: true },
  ] as never);
  vi.mocked(reportsApi.teamDay).mockResolvedValue({ rows: [] } as never);
  vi.mocked(api.get).mockResolvedValue({
    count: 25,
    next: "http://api/?page=2",
    results: [
      {
        id: "a-1",
        actor_name: "Owner",
        action: "auth.password.login",
        entity_type: "User",
        entity_id: "12345678-aaaa",
        branch: null,
        created_at: "2026-12-15T10:00:00Z",
      },
    ],
  } as never);
});

describe("OWNER dashboard", () => {
  it("switches between today and monthly views", async () => {
    renderWithProviders(<OwnerDashboardPage />);
    expect(await screen.findByRole("heading", { name: "Jamoa nazorati" })).toBeInTheDocument();
    expect(await screen.findByText("BUGUNGI-DAVOMAT")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Oylik ko‘rsatkichlar" }));

    expect(await screen.findByText("Jami xodimlar")).toBeInTheDocument();
    expect(screen.getByText("Tasdiqlangan jami")).toBeInTheDocument();
    expect(screen.queryByText("BUGUNGI-DAVOMAT")).not.toBeInTheDocument();
  });
});

describe("OWNER audit log", () => {
  it("paginates the append-only history", async () => {
    renderWithProviders(<OwnerAuditLogsPage />);
    expect((await screen.findAllByText(/Kirish: Tizimga kirish/)).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Keyingi/ }));

    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/audit/", { params: { page: 2 } }),
    );
  });
});
