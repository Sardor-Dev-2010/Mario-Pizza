/** Manager bonus/penalty filtering + real advances (Phase 22 intentional change). */

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdvancesPage } from "@/features/advances/pages/AdvancesPage";
import { compensationApi } from "@/features/compensation/api/compensation.api";
import { AdjustmentsPage } from "@/features/compensation/pages/AdjustmentsPage";
import { employeeApi } from "@/features/employees/api/employee.api";
import { advancesApi } from "@/services/api/advances";
import { branchesApi } from "@/services/api/branches";
import { departmentsApi } from "@/services/api/departments";
import { employeesApi } from "@/services/api/employees";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/compensation/api/compensation.api", () => ({
  compensationApi: {
    adjustments: vi.fn(),
    penalties: vi.fn().mockResolvedValue({ count: 0, results: [], next: null, previous: null }),
    adjustmentAction: vi.fn(),
    createAdjustment: vi.fn(),
    periods: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));
vi.mock("@/services/api/employees", () => ({ employeesApi: { list: vi.fn() } }));
vi.mock("@/services/api/advances", () => ({
  advancesApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), act: vi.fn(), markPaid: vi.fn() },
}));
vi.mock("@/services/api/departments", () => ({ departmentsApi: { list: vi.fn() } }));
vi.mock("@/features/employees/api/employee.api", () => ({ employeeApi: { list: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "MANAGER" }, ["b-1"]);
  vi.mocked(compensationApi.adjustments).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
  vi.mocked(compensationApi.adjustmentAction).mockResolvedValue({} as never);
  vi.mocked(compensationApi.createAdjustment).mockResolvedValue({} as never);
  vi.mocked(branchesApi.list).mockResolvedValue({ count: 0, results: [] } as never);
  vi.mocked(employeesApi.list).mockResolvedValue({ count: 0, results: [] } as never);
  vi.mocked(advancesApi.list).mockResolvedValue({ count: 0, results: [] } as never);
  vi.mocked(compensationApi.periods).mockResolvedValue({ count: 0, results: [] } as never);
  vi.mocked(departmentsApi.list).mockResolvedValue({ count: 0, results: [] } as never);
  vi.mocked(employeeApi.list).mockResolvedValue({ count: 0, results: [] } as never);
});

describe("manager adjustments", () => {
  it("filters bonuses and penalties independently", async () => {
    const { unmount } = renderWithProviders(<AdjustmentsPage />, { route: "/manager/bonuses" });
    await screen.findByRole("heading", { name: "Bonuslar" });
    expect(compensationApi.adjustments).toHaveBeenCalledWith({ adjustment_type: "BONUS" });
    unmount();

    renderWithProviders(<AdjustmentsPage />, { route: "/manager/penalties" });
    await screen.findByRole("heading", { name: "Jarimalar" });
    expect(compensationApi.penalties).toHaveBeenCalledOnce();
    expect(compensationApi.adjustments).toHaveBeenCalledTimes(1);
  });

  it("renders the real advances module (not the old placeholder)", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/manager/advances" });
    expect(await screen.findByText("Avans topilmadi")).toBeInTheDocument();
    expect(screen.getByText("Avanslar", { selector: "h1" })).toBeInTheDocument();
    expect(screen.queryByText("Avanslar hozircha ulanmagan")).not.toBeInTheDocument();
    expect(screen.queryByText("Bonuslar")).not.toBeInTheDocument();
  });
});
