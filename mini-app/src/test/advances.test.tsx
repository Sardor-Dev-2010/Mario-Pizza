/**Phase 22: advance management + employee history pages, validation, review, payroll link.*/

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdvancesPage } from "@/features/advances/pages/AdvancesPage";
import { MyAdvancesPage } from "@/features/advances/pages/MyAdvancesPage";
import { compensationApi } from "@/features/compensation/api/compensation.api";
import { employeeApi } from "@/features/employees/api/employee.api";
import { advancesApi } from "@/services/api/advances";
import { branchesApi } from "@/services/api/branches";
import { departmentsApi } from "@/services/api/departments";
import type { Advance, Paginated } from "@/types/api";

import { authenticate, renderWithProviders, resetStores } from "./helpers";
import { useToastStore } from "@/stores/ui";

vi.mock("@/services/api/advances", () => ({
  advancesApi: {
    list: vi.fn(),
    detail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    act: vi.fn(),
    markPaid: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));
vi.mock("@/services/api/departments", () => ({ departmentsApi: { list: vi.fn() } }));
vi.mock("@/features/employees/api/employee.api", () => ({ employeeApi: { list: vi.fn() } }));
vi.mock("@/features/compensation/api/compensation.api", () => ({
  compensationApi: { periods: vi.fn() },
}));

const ADVANCE: Advance = {
  id: "a-1",
  employee: "u-1",
  employee_name: "Aziz Karimov",
  branch: "b-1",
  branch_name: "Markaziy",
  department: "d-1",
  department_name: "Kechki smena",
  amount: "50000.00",
  currency: "UZS",
  advance_date: "2026-12-20",
  description: "Avans",
  status: "PENDING",
  created_by: "m-1",
  created_by_name: "M Mgr",
  approved_by: null,
  approved_by_name: null,
  approved_at: null,
  payroll_period: null,
  payroll_period_label: null,
  has_payroll_deduction: false,
  paid_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

function paginated(results: Advance[]): Paginated<Advance> {
  return { count: results.length, next: null, previous: null, results };
}

function toastMessages(): string[] {
  return useToastStore.getState().toasts.map((entry) => entry.message);
}

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "OWNER" }, ["b-1"]);
  vi.mocked(advancesApi.list).mockResolvedValue(paginated([ADVANCE]) as never);
  vi.mocked(branchesApi.list).mockResolvedValue([{ id: "b-1", name: "Markaziy" }] as never);
  vi.mocked(departmentsApi.list).mockResolvedValue(
    paginated([{ id: "d-1", name: "Kechki smena" }] as never) as never,
  );
  vi.mocked(employeeApi.list).mockResolvedValue(
    paginated([{ employee_id: "u-1", full_name: "Aziz Karimov" }] as never) as never,
  );
  vi.mocked(compensationApi.periods).mockResolvedValue(paginated([]) as never);
});

describe("advances management page", () => {
  it("renders scoped advances with employee, amount, date, status, payroll", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    expect(await screen.findAllByText("Aziz Karimov")).not.toHaveLength(0);
    expect(screen.getAllByText(/50\s*000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kutilmoqda").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2026-12-20").length).toBeGreaterThan(0);
    expect(advancesApi.list).toHaveBeenCalled();
  });

  it("debounces search into the list request", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.change(screen.getByLabelText("Avanslarni qidirish"), {
      target: { value: "kafe" },
    });
    await waitFor(
      () => {
        expect(advancesApi.list).toHaveBeenCalledWith(expect.objectContaining({ search: "kafe" }));
      },
      { timeout: 2000 },
    );
  });

  it("applies status, branch, department, date filters", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.change(screen.getByLabelText("Holat"), { target: { value: "APPROVED" } });
    await waitFor(() =>
      expect(advancesApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ status: "APPROVED" }),
      ),
    );
    fireEvent.change(screen.getByLabelText("Filial bo‘yicha"), { target: { value: "b-1" } });
    await waitFor(() =>
      expect(advancesApi.list).toHaveBeenCalledWith(expect.objectContaining({ branch_id: "b-1" })),
    );
    fireEvent.change(screen.getByLabelText("Bo‘lim bo‘yicha"), { target: { value: "d-1" } });
    await waitFor(() =>
      expect(advancesApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ department_id: "d-1" }),
      ),
    );
    fireEvent.change(screen.getByLabelText("Dan"), { target: { value: "2026-12-01" } });
    await waitFor(() =>
      expect(advancesApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ date_from: "2026-12-01" }),
      ),
    );
  });

  it("shows empty state when nothing matches", async () => {
    vi.mocked(advancesApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    expect(await screen.findByText("Avans topilmadi")).toBeInTheDocument();
  });

  it("surfaces list errors with retry", async () => {
    vi.mocked(advancesApi.list).mockRejectedValue(new Error("boom"));
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    expect(await screen.findByRole("button", { name: /Qaytadan/ })).toBeInTheDocument();
  });

  it("validates amount, date, employee before creating", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi avans/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Xodimni tanlang.")).toBeInTheDocument();
    expect(advancesApi.create).not.toHaveBeenCalled();
  });

  it("rejects non-positive amount", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi avans/ }));
    fireEvent.change(screen.getByLabelText("Xodim"), { target: { value: "u-1" } });
    fireEvent.change(screen.getByLabelText("Summa"), { target: { value: "-100" } });
    fireEvent.change(screen.getByLabelText("Sana"), { target: { value: "2026-12-25" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Summa noldan katta bo‘lishi kerak.")).toBeInTheDocument();
    expect(advancesApi.create).not.toHaveBeenCalled();
  });

  it("rejects zero amount", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi avans/ }));
    fireEvent.change(screen.getByLabelText("Xodim"), { target: { value: "u-1" } });
    fireEvent.change(screen.getByLabelText("Summa"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Sana"), { target: { value: "2026-12-25" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Summa noldan katta bo‘lishi kerak.")).toBeInTheDocument();
    expect(advancesApi.create).not.toHaveBeenCalled();
  });

  it("rejects missing date", async () => {
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi avans/ }));
    fireEvent.change(screen.getByLabelText("Xodim"), { target: { value: "u-1" } });
    fireEvent.change(screen.getByLabelText("Summa"), { target: { value: "1000" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Avans sanasi majburiy.")).toBeInTheDocument();
    expect(advancesApi.create).not.toHaveBeenCalled();
  });

  it("creates an advance for a chosen employee", async () => {
    vi.mocked(advancesApi.create).mockResolvedValue(ADVANCE as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi avans/ }));
    fireEvent.change(screen.getByLabelText("Xodim"), { target: { value: "u-1" } });
    fireEvent.change(screen.getByLabelText("Filial"), { target: { value: "b-1" } });
    fireEvent.change(screen.getByLabelText("Summa"), { target: { value: "25000" } });
    fireEvent.change(screen.getByLabelText("Sana"), { target: { value: "2026-12-25" } });
    fireEvent.change(screen.getByLabelText("Sabab / izoh"), { target: { value: "Kunlik avans" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    await waitFor(() => expect(advancesApi.create).toHaveBeenCalledTimes(1));
    expect(advancesApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        employee: "u-1",
        branch: "b-1",
        amount: 25000,
        advance_date: "2026-12-25",
        description: "Kunlik avans",
      }),
    );
    await waitFor(() => expect(toastMessages()).toContain("Avans so‘rovi yuborildi"));
  });

  it("edits only amount/date/description while pending", async () => {
    vi.mocked(advancesApi.update).mockResolvedValue(ADVANCE as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "O‘zgartirish" })[0]);
    expect(screen.queryByLabelText("Xodim")).toBeNull(); // employee locked
    fireEvent.change(screen.getByLabelText("Summa"), { target: { value: "60000" } });
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    await waitFor(() => expect(advancesApi.update).toHaveBeenCalledTimes(1));
    expect(advancesApi.update).toHaveBeenCalledWith(
      "a-1",
      expect.objectContaining({ amount: 60000 }),
    );
  });

  it("approves a pending advance after confirmation", async () => {
    vi.mocked(advancesApi.act).mockResolvedValue({ ...ADVANCE, status: "APPROVED" } as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Tasdiqlash" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Tasdiqlash, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tasdiqlash" }));
    await waitFor(() => expect(advancesApi.act).toHaveBeenCalledWith("a-1", "approve"));
    await waitFor(() => expect(toastMessages()).toContain("Avans tasdiqlandi"));
  });

  it("rejects a pending advance after confirmation", async () => {
    vi.mocked(advancesApi.act).mockResolvedValue({ ...ADVANCE, status: "REJECTED" } as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Rad etish" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Rad etish, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Rad etish" }));
    await waitFor(() => expect(advancesApi.act).toHaveBeenCalledWith("a-1", "reject"));
  });

  it("cancels a pending advance after confirmation", async () => {
    vi.mocked(advancesApi.act).mockResolvedValue({ ...ADVANCE, status: "CANCELLED" } as never);
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Bekor qilish" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Bekor qilish, Aziz Karimov/ });
    const confirmButtons = within(dialog).getAllByRole("button", { name: "Bekor qilish" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);
    await waitFor(() => expect(advancesApi.act).toHaveBeenCalledWith("a-1", "cancel"));
  });

  it("surfaces backend conflicts as error toasts", async () => {
    vi.mocked(advancesApi.act).mockRejectedValue(new Error("Conflict"));
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Tasdiqlash" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Tasdiqlash, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tasdiqlash" }));
    await waitFor(() => expect(toastMessages().some((m) => m.includes("Conflict"))).toBe(true));
  });

  it("shows no review actions for rejected/paid advances", async () => {
    vi.mocked(advancesApi.list).mockResolvedValue(
      paginated([{ ...ADVANCE, status: "REJECTED" }]) as never,
    );
    const { unmount } = renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rad etish" })).toBeNull();
    expect(screen.queryByRole("button", { name: "O‘zgartirish" })).toBeNull();
    unmount();

    vi.mocked(advancesApi.list).mockResolvedValue(
      paginated([
        { ...ADVANCE, status: "PAID", has_payroll_deduction: true, payroll_period_label: "X" },
      ]) as never,
    );
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    expect(screen.queryByRole("button", { name: "To‘langan deb belgilash" })).toBeNull();
  });
});

describe("mark-paid payroll link", () => {
  function mockApproved() {
    vi.mocked(advancesApi.list).mockResolvedValue(
      paginated([{ ...ADVANCE, status: "APPROVED" }]) as never,
    );
    vi.mocked(advancesApi.markPaid).mockResolvedValue({ ...ADVANCE, status: "PAID" } as never);
  }

  it("marks paid without a payroll period (cash)", async () => {
    mockApproved();
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "To‘langan deb belgilash" })[0]);
    const dialog = await screen.findByRole("dialog", {
      name: /To‘langan deb belgilash, Aziz Karimov/,
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "To‘langan deb belgilash" }));
    await waitFor(() => expect(advancesApi.markPaid).toHaveBeenCalledWith("a-1", {}));
  });

  it("links an open matching payroll period (single deduction)", async () => {
    mockApproved();
    vi.mocked(compensationApi.periods).mockResolvedValue(
      paginated([
        {
          id: "p1",
          branch: "b-1",
          branch_name: "Markaziy",
          period_start: "2026-12-01",
          period_end: "2026-12-31",
          status: "DRAFT",
          currency: "UZS",
          created_by: "m-1",
          approved_by: null,
          approved_at: null,
          closed_at: null,
          record_count: 0,
        },
        {
          id: "p-closed",
          branch: "b-1",
          period_start: "2026-12-01",
          period_end: "2026-12-31",
          status: "CLOSED",
          currency: "UZS",
        },
        {
          id: "p-calculated",
          branch: "b-1",
          period_start: "2026-12-01",
          period_end: "2026-12-31",
          status: "CALCULATED",
          currency: "UZS",
        },
        {
          id: "p-other-branch",
          branch: "b-2",
          period_start: "2026-12-01",
          period_end: "2026-12-31",
          status: "DRAFT",
          currency: "UZS",
        },
      ] as never) as never,
    );
    renderWithProviders(<AdvancesPage />, { route: "/owner/advances" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "To‘langan deb belgilash" })[0]);
    const dialog = await screen.findByRole("dialog", {
      name: /To‘langan deb belgilash, Aziz Karimov/,
    });
    const select = within(dialog).getByLabelText("Payroll davr (ixtiyoriy)");
    // wait for periods query
    await waitFor(() => {
      const options = within(dialog).getAllByRole("option");
      expect(options.some((o) => o.textContent?.includes("2026-12-01"))).toBe(true);
    });
    const options = within(dialog).getAllByRole("option");
    // closed, calculated and other-branch periods filtered out; only matching draft offered
    const periodOption = options.find((o) => o.textContent?.includes("2026-12-01"));
    expect(periodOption).toBeDefined();
    expect(options.find((o) => (o as HTMLOptionElement).value === "p-closed")).toBeUndefined();
    expect(options.find((o) => (o as HTMLOptionElement).value === "p-calculated")).toBeUndefined();
    expect(
      options.find((o) => (o as HTMLOptionElement).value === "p-other-branch"),
    ).toBeUndefined();
    fireEvent.change(select, { target: { value: "p1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "To‘langan deb belgilash" }));
    await waitFor(() =>
      expect(advancesApi.markPaid).toHaveBeenCalledWith("a-1", { payroll_period_id: "p1" }),
    );
    await waitFor(() =>
      expect(toastMessages()).toContain("Avans to‘landi va payroll chegirmasi yaratildi"),
    );
  });
});

describe("my advances page", () => {
  it("lists own advances with status and payroll note", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(advancesApi.list).mockResolvedValue(
      paginated([
        { ...ADVANCE, status: "PAID", has_payroll_deduction: true, payroll_period_label: "X" },
      ]) as never,
    );
    renderWithProviders(<MyAdvancesPage />, { route: "/employee/advances" });
    expect(await screen.findAllByText(/50\s*000/)).not.toHaveLength(0);
    expect(screen.getAllByText("To‘langan").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rad etish" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Yangi avans/ })).toBeNull(); // no create for employees
  });

  it("cancels own pending/approved advance after confirmation", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(advancesApi.act).mockResolvedValue({ ...ADVANCE, status: "CANCELLED" } as never);
    renderWithProviders(<MyAdvancesPage />, { route: "/employee/advances" });
    await screen.findAllByText(/50\s*000/);
    fireEvent.click(screen.getAllByRole("button", { name: "Bekor qilish" })[0]);
    expect(await screen.findByText("Avansni bekor qilish")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ha, bekor qilish" }));
    await waitFor(() => expect(advancesApi.act).toHaveBeenCalledWith("a-1", "cancel"));
    await waitFor(() => expect(toastMessages()).toContain("Avans so‘rovi bekor qilindi"));
  });

  it("shows empty state", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(advancesApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<MyAdvancesPage />, { route: "/employee/advances" });
    expect(await screen.findByText("Hali avanslar yo‘q")).toBeInTheDocument();
  });

  it("filters own advances", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    renderWithProviders(<MyAdvancesPage />, { route: "/employee/advances" });
    await screen.findAllByText(/50\s*000/);
    fireEvent.change(screen.getByLabelText("Holat"), { target: { value: "PAID" } });
    await waitFor(() =>
      expect(advancesApi.list).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID" })),
    );
  });
});
