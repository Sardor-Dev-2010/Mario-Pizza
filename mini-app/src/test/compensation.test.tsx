/**Phase 6 Module 2 — Compensation frontend tests.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { compensationApi } from "@/features/compensation/api/compensation.api";
import { AdjustmentsPage } from "@/features/compensation/pages/AdjustmentsPage";
import { CompensationDashboardPage } from "@/features/compensation/pages/CompensationDashboardPage";
import { MyCompensationPage } from "@/features/compensation/pages/MyCompensationPage";
import { PayrollPage } from "@/features/compensation/pages/PayrollPage";
import { SalaryManagementPage } from "@/features/compensation/pages/SalaryManagementPage";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/compensation/api/compensation.api", () => ({
  compensationApi: {
    policy: vi.fn(),
    updatePolicy: vi.fn(),
    salaries: vi.fn(),
    createSalary: vi.fn(),
    activateSalary: vi.fn(),
    adjustments: vi.fn(),
    createAdjustment: vi.fn(),
    adjustmentAction: vi.fn(),
    periods: vi.fn(),
    createPeriod: vi.fn(),
    periodAction: vi.fn(),
    records: vi.fn(),
    employeeHistory: vi.fn(),
    employeeSummary: vi.fn(),
    report: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));
vi.mock("@/services/api/employees", () => ({
  employeesApi: { list: vi.fn(), detail: vi.fn(), update: vi.fn() },
}));

const paginated = <T,>(results: T[]) => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});

const salaryRow = {
  id: "s-1",
  employee: mockUser.id,
  employee_name: "Doni Olimov",
  branch: "b-1",
  branch_name: "Toshkent",
  salary_type: "MONTHLY" as const,
  base_salary: "3000000.00",
  hourly_rate: null,
  currency: "UZS",
  effective_from: "2026-01-01",
  effective_until: null,
  status: "ACTIVE",
};
const adjustmentRow = {
  id: "a-1",
  employee: mockUser.id,
  employee_name: "Doni Olimov",
  branch: "b-1",
  branch_name: "Toshkent",
  adjustment_type: "BONUS" as const,
  amount: "100000.00",
  currency: "UZS",
  reason: "Yaxshi ish",
  effective_date: "2026-12-05",
  payroll_period: null,
  status: "PENDING",
  created_by: "m-1",
  created_by_name: "Manager",
  approved_by: null,
  approved_by_name: null,
  approved_at: null,
  reverses: null,
};
const periodRow = {
  id: "p-1",
  branch: "b-1",
  branch_name: "Toshkent",
  period_start: "2026-12-01",
  period_end: "2026-12-05",
  status: "DRAFT",
  currency: "UZS",
  created_by: "m-1",
  approved_by: null,
  approved_at: null,
  closed_at: null,
  record_count: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ ...mockUser, role: "MANAGER" });
  vi.mocked(branchesApi.list).mockResolvedValue([
    { id: "b-1", name: "Toshkent", timezone: "Asia/Tashkent", address: "", is_active: true },
  ] as never);
  vi.mocked(employeesApi.list).mockResolvedValue(
    paginated([{ ...mockUser, branch_ids: ["b-1"], membership_count: 1 }]) as never,
  );
  vi.mocked(compensationApi.report).mockResolvedValue({
    totals: {
      records: 1,
      employees: 1,
      gross_amount: "3000000",
      bonus_total: "100000",
      deduction_total: "0",
      net_amount: "3100000",
    },
    by_status: [],
  } as never);
  vi.mocked(compensationApi.policy).mockResolvedValue({
    id: "pol-1",
    branch: "b-1",
    branch_name: "Toshkent",
    currency: "UZS",
    monthly_proration: "FULL_PERIOD",
    minutes_per_hour: 60,
    rounding_decimal_places: 2,
    rounding_mode: "ROUND_HALF_UP",
    overtime_enabled: false,
    overtime_multiplier: null,
    is_active: true,
    is_complete: true,
  } as never);
  vi.mocked(compensationApi.salaries).mockResolvedValue(paginated([salaryRow]) as never);
  vi.mocked(compensationApi.adjustments).mockResolvedValue(paginated([adjustmentRow]) as never);
  vi.mocked(compensationApi.periods).mockResolvedValue(paginated([periodRow]) as never);
  vi.mocked(compensationApi.records).mockResolvedValue(paginated([]) as never);
  vi.mocked(compensationApi.employeeSummary).mockResolvedValue({
    count: 1,
    gross_amount: "3200000",
    net_amount: "3100000",
    bonus_total: "100000",
    deduction_total: "0",
  } as never);
  vi.mocked(compensationApi.employeeHistory).mockResolvedValue(paginated([]) as never);
  vi.mocked(compensationApi.adjustmentAction).mockResolvedValue(adjustmentRow as never);
  vi.mocked(compensationApi.periodAction).mockResolvedValue(periodRow as never);
});

describe("compensation dashboard", () => {
  it("renders real totals from the report API", async () => {
    renderWithProviders(<CompensationDashboardPage />);
    expect(await screen.findByText("Jami maosh")).toBeInTheDocument();
    expect(screen.getByText("Mukofotlar")).toBeInTheDocument();
    expect(compensationApi.report).toHaveBeenCalled();
  });

  it("shows empty state when report has no data", async () => {
    vi.mocked(compensationApi.report).mockResolvedValue({
      totals: {
        records: 0,
        employees: 0,
        gross_amount: "0",
        bonus_total: "0",
        deduction_total: "0",
        net_amount: "0",
      },
      by_status: [],
    } as never);
    renderWithProviders(<CompensationDashboardPage />);
    expect(await screen.findByText("Jami maosh")).toBeInTheDocument();
  });
});

describe("salary management", () => {
  it("renders salary rows and creates a validated agreement", async () => {
    renderWithProviders(<SalaryManagementPage />);
    expect((await screen.findAllByText("Doni Olimov")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Yangi shartnoma" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(dialog.querySelector("button.bg-indigo") as HTMLButtonElement);
    expect(await screen.findByText("Xodim tanlanishi shart")).toBeInTheDocument();
    expect(compensationApi.createSalary).not.toHaveBeenCalled();
  });
});

describe("adjustments", () => {
  it("approves a pending adjustment through the API", async () => {
    renderWithProviders(<AdjustmentsPage />);
    const approve = (await screen.findAllByRole("button", { name: "Tasdiqlash" }))[0];
    fireEvent.click(approve);
    await waitFor(() =>
      expect(compensationApi.adjustmentAction).toHaveBeenCalledWith("a-1", "approve", { note: "" }),
    );
  });
});

describe("payroll", () => {
  it("renders periods and triggers calculation", async () => {
    renderWithProviders(<PayrollPage />);
    expect((await screen.findAllByText("Toshkent")).length).toBeGreaterThan(0);
    fireEvent.click((await screen.findAllByRole("button", { name: "Hisoblash" }))[0]);
    await waitFor(() =>
      expect(vi.mocked(compensationApi.periodAction).mock.calls[0].slice(0, 2)).toEqual([
        "p-1",
        "calculate",
      ]),
    );
  });
});

describe("employee self-service", () => {
  it("shows only own summary and history", async () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<MyCompensationPage />);
    expect(await screen.findByText("Mening maoshim")).toBeInTheDocument();
    expect(compensationApi.employeeSummary).toHaveBeenCalledWith(mockUser.id);
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).not.toBeInTheDocument();
  });

  it("distinguishes no payroll calculation from a real zero", async () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    vi.mocked(compensationApi.employeeSummary).mockResolvedValue({
      count: 0,
      gross_amount: "0",
      net_amount: "0",
      bonus_total: "0",
      deduction_total: "0",
    } as never);
    renderWithProviders(<MyCompensationPage />);
    expect(await screen.findByText("Hali hisob-kitob qilinmagan")).toBeInTheDocument();
    expect(screen.queryByText("Jami hisoblangan")).not.toBeInTheDocument();
  });

  it("shows gross and net separately when payroll exists", async () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<MyCompensationPage />);
    expect(await screen.findByText("Jami hisoblangan")).toBeInTheDocument();
    expect(screen.getByText("To‘lanadigan")).toBeInTheDocument();
  });
});
