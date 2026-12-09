/**Phase 22: department page list, filters, validation, soft delete and role scope UI.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DepartmentsPage } from "@/features/departments/pages/DepartmentsPage";
import { branchesApi } from "@/services/api/branches";
import { departmentsApi } from "@/services/api/departments";
import type { Department, Paginated } from "@/types/api";

import { authenticate, renderWithProviders, resetStores } from "./helpers";
import { useToastStore } from "@/stores/ui";

function toastMessages(): string[] {
  return useToastStore.getState().toasts.map((entry) => entry.message);
}

vi.mock("@/services/api/departments", () => ({
  departmentsApi: {
    list: vi.fn(),
    detail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));

const DEPARTMENT: Department = {
  id: "d-1",
  name: "Kechki smena",
  description: "Kechki smena bo‘limi",
  branch: null,
  branch_name: null,
  is_active: true,
  employee_count: 4,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const OWN_BRANCH = { id: "b-1", name: "Markaziy" } as never;

function paginated(results: Department[]): Paginated<Department> {
  return { count: results.length, next: null, previous: null, results };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "OWNER" }, ["b-1"]);
  vi.mocked(departmentsApi.list).mockResolvedValue(paginated([DEPARTMENT]) as never);
  vi.mocked(branchesApi.list).mockResolvedValue([OWN_BRANCH] as never);
});

describe("departments page", () => {
  it("renders scoped departments with branch, count and status", async () => {
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    expect((await screen.findAllByText("Kechki smena")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Butun kompaniya").length).toBeGreaterThan(0);
    expect(screen.getAllByText("4").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Faol").length).toBeGreaterThan(0);
    expect(departmentsApi.list).toHaveBeenCalled();
  });

  it("debounces search into the list request", async () => {
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.change(screen.getByLabelText("Bo‘lim qidirish"), {
      target: { value: "kassa" },
    });
    await waitFor(
      () => {
        expect(departmentsApi.list).toHaveBeenCalledWith(
          expect.objectContaining({ search: "kassa" }),
        );
      },
      { timeout: 2000 },
    );
  });

  it("shows empty state when the scope has no departments", async () => {
    vi.mocked(departmentsApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    expect(await screen.findByText("Bo‘lim topilmadi")).toBeInTheDocument();
  });

  it("validates the required name before creating", async () => {
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.click(screen.getByRole("button", { name: /Yangi bo‘lim/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yaratish" }));
    expect(await screen.findByText("Bo‘lim nomi majburiy.")).toBeInTheDocument();
    expect(departmentsApi.create).not.toHaveBeenCalled();
  });

  it("creates a company-wide department as owner", async () => {
    vi.mocked(departmentsApi.create).mockResolvedValue(DEPARTMENT as never);
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.click(screen.getByRole("button", { name: /Yangi bo‘lim/ }));
    fireEvent.change(screen.getByLabelText("Nomi"), { target: { value: "Boshqaruv" } });
    // Owner may leave the branch empty → company-wide department.
    fireEvent.change(screen.getByLabelText("Filial"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Yaratish" }));
    await waitFor(() => expect(departmentsApi.create).toHaveBeenCalledTimes(1));
    expect(departmentsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Boshqaruv", branch: null }),
    );
    await waitFor(() => expect(toastMessages()).toContain("Bo‘lim yaratildi"));
  });

  it("does not offer the company-wide option to managers", async () => {
    authenticate({ role: "MANAGER" }, ["b-1"]);
    renderWithProviders(<DepartmentsPage />, { route: "/manager/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.click(screen.getByRole("button", { name: /Yangi bo‘lim/ }));
    const branchSelect = screen.getByLabelText("Filial") as HTMLSelectElement;
    expect(branchSelect).not.toHaveTextContent("Butun kompaniya");
    // Default selection is the manager‘s own branch, so saving stays in scope.
    expect(branchSelect.value).toBe("b-1");
  });

  it("requires a branch for managers when none is available", async () => {
    authenticate({ role: "MANAGER" }, []);
    vi.mocked(branchesApi.list).mockResolvedValue([] as never);
    renderWithProviders(<DepartmentsPage />, { route: "/manager/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.click(screen.getByRole("button", { name: /Yangi bo‘lim/ }));
    fireEvent.change(screen.getByLabelText("Nomi"), { target: { value: "Bo‘lim" } });
    fireEvent.click(screen.getByRole("button", { name: "Yaratish" }));
    expect(await screen.findByText("Menejer uchun filial majburiy.")).toBeInTheDocument();
    expect(departmentsApi.create).not.toHaveBeenCalled();
  });

  it("soft deletes after explicit confirmation", async () => {
    vi.mocked(departmentsApi.remove).mockResolvedValue({
      ...DEPARTMENT,
      is_active: false,
    } as never);
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    await screen.findAllByText("Kechki smena");
    fireEvent.click(screen.getAllByRole("button", { name: "O‘chirish" })[0]);
    expect(await screen.findByText("Bo‘limni o‘chirish")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ha, o‘chirish" }));
    await waitFor(() => expect(departmentsApi.remove).toHaveBeenCalledWith("d-1"));
    await waitFor(() => expect(toastMessages()).toContain("Bo‘lim faol emas holatga o‘tkazildi"));
  });

  it("surfaces list errors with a retry action", async () => {
    vi.mocked(departmentsApi.list).mockRejectedValue(new Error("boom"));
    renderWithProviders(<DepartmentsPage />, { route: "/owner/departments" });
    expect(await screen.findByRole("button", { name: /Qaytadan/ })).toBeInTheDocument();
  });
});
