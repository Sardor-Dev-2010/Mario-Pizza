/**Employees only load their own shifts: no employee directory, templates or branch admin calls.*/

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ShiftsPage } from "@/features/shifts/pages/ShiftsPage";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { shiftsApi } from "@/services/api/shifts";
import { useBranchStore } from "@/stores/branch";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/shifts", () => ({
  shiftsApi: { list: vi.fn(), templates: vi.fn(), create: vi.fn() },
}));
vi.mock("@/services/api/employees", () => ({ employeesApi: { list: vi.fn() } }));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));

const emptyPage = { count: 0, next: null, previous: null, results: [] };

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "EMPLOYEE" }, ["b-1"]);
  useBranchStore.setState({ activeBranchId: "b-1" });
  vi.mocked(shiftsApi.list).mockResolvedValue(emptyPage as never);
  vi.mocked(shiftsApi.templates).mockResolvedValue([] as never);
  vi.mocked(employeesApi.list).mockResolvedValue(emptyPage as never);
  vi.mocked(branchesApi.list).mockResolvedValue([] as never);
});

describe("employee shifts", () => {
  it("does not load management data or show creation for employees", async () => {
    renderWithProviders(<ShiftsPage />, { route: "/employee/shifts" });
    expect(await screen.findByText("Mening smenalarim")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Smena qo‘shish/ })).not.toBeInTheDocument();
    expect(employeesApi.list).not.toHaveBeenCalled();
    expect(shiftsApi.templates).not.toHaveBeenCalled();
    expect(branchesApi.list).not.toHaveBeenCalled();
  });
});
