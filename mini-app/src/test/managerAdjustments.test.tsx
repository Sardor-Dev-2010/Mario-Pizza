/** Manager bonus/penalty filtering and unimplemented advance boundary. */

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { compensationApi } from "@/features/compensation/api/compensation.api";
import { AdjustmentsPage } from "@/features/compensation/pages/AdjustmentsPage";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/compensation/api/compensation.api", () => ({
  compensationApi: { adjustments: vi.fn(), adjustmentAction: vi.fn(), createAdjustment: vi.fn() },
}));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));
vi.mock("@/services/api/employees", () => ({ employeesApi: { list: vi.fn() } }));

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
});

describe("manager adjustments", () => {
  it("filters bonuses and penalties independently", async () => {
    const { unmount } = renderWithProviders(<AdjustmentsPage />, { route: "/manager/bonuses" });
    await screen.findByText("Bonuslar");
    expect(compensationApi.adjustments).toHaveBeenCalledWith({ adjustment_type: "BONUS" });
    unmount();

    renderWithProviders(<AdjustmentsPage />, { route: "/manager/penalties" });
    await screen.findByText("Jarimalar");
    expect(compensationApi.adjustments).toHaveBeenCalledWith({ adjustment_type: "DEDUCTION" });
  });

  it("does not mix unrelated adjustments into unimplemented advances", async () => {
    renderWithProviders(<AdjustmentsPage />, { route: "/manager/advances" });
    expect(await screen.findByText("Avanslar hozircha ulanmagan")).toBeInTheDocument();
    expect(screen.queryByText("Bonuslar")).not.toBeInTheDocument();
  });
});
