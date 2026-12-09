/**Phase 22: day-off management + self-service pages, validation, review and scope UI.*/

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DayOffsPage } from "@/features/dayoffs/pages/DayOffsPage";
import { MyDayOffsPage } from "@/features/dayoffs/pages/MyDayOffsPage";
import { branchesApi } from "@/services/api/branches";
import { dayOffsApi } from "@/services/api/dayoffs";
import { departmentsApi } from "@/services/api/departments";
import { employeeApi } from "@/features/employees/api/employee.api";
import type { DayOff, Paginated } from "@/types/api";

import { authenticate, renderWithProviders, resetStores } from "./helpers";
import { useToastStore } from "@/stores/ui";

vi.mock("@/services/api/dayoffs", () => ({
  dayOffsApi: { list: vi.fn(), detail: vi.fn(), create: vi.fn(), update: vi.fn(), act: vi.fn() },
}));
vi.mock("@/services/api/branches", () => ({ branchesApi: { list: vi.fn() } }));
vi.mock("@/services/api/departments", () => ({ departmentsApi: { list: vi.fn() } }));
vi.mock("@/features/employees/api/employee.api", () => ({ employeeApi: { list: vi.fn() } }));

const REQUEST: DayOff = {
  id: "do-1",
  employee: "u-1",
  employee_name: "Aziz Karimov",
  branch: "b-1",
  branch_name: "Markaziy",
  department: "d-1",
  department_name: "Kechki smena",
  start_date: "2026-12-20",
  end_date: "2026-12-22",
  day_off_type: "PAID_LEAVE",
  status: "PENDING",
  reason: "Ta‘til",
  created_by: "u-1",
  created_by_name: "Aziz Karimov",
  reviewed_by: null,
  reviewed_by_name: null,
  reviewed_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

function paginated(results: DayOff[]): Paginated<DayOff> {
  return { count: results.length, next: null, previous: null, results };
}

function toastMessages(): string[] {
  return useToastStore.getState().toasts.map((entry) => entry.message);
}

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "OWNER" }, ["b-1"]);
  vi.mocked(dayOffsApi.list).mockResolvedValue(paginated([REQUEST]) as never);
  vi.mocked(branchesApi.list).mockResolvedValue([{ id: "b-1", name: "Markaziy" }] as never);
  vi.mocked(departmentsApi.list).mockResolvedValue(
    paginated([{ id: "d-1", name: "Kechki smena" }] as never) as never,
  );
  vi.mocked(employeeApi.list).mockResolvedValue(
    paginated([{ employee_id: "u-1", full_name: "Aziz Karimov" }] as never) as never,
  );
});

describe("day-offs management page", () => {
  it("renders scoped requests with employee, dates, type and status", async () => {
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    expect(await screen.findAllByText("Aziz Karimov")).not.toHaveLength(0);
    expect(screen.getAllByText("2026-12-20 dan 2026-12-22 gacha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pullik ta‘til").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kutilmoqda").length).toBeGreaterThan(0);
    expect(dayOffsApi.list).toHaveBeenCalled();
  });

  it("debounces search into the list request", async () => {
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.change(screen.getByLabelText("Dam olish so‘rovlarini qidirish"), {
      target: { value: "kasallik" },
    });
    await waitFor(
      () => {
        expect(dayOffsApi.list).toHaveBeenCalledWith(
          expect.objectContaining({ search: "kasallik" }),
        );
      },
      { timeout: 2000 },
    );
  });

  it("applies status and date filters to the request", async () => {
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.change(screen.getByLabelText("Holat"), { target: { value: "APPROVED" } });
    await waitFor(() =>
      expect(dayOffsApi.list).toHaveBeenCalledWith(expect.objectContaining({ status: "APPROVED" })),
    );
    fireEvent.change(screen.getByLabelText("Dan"), { target: { value: "2026-12-01" } });
    await waitFor(() =>
      expect(dayOffsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ date_from: "2026-12-01" }),
      ),
    );
  });

  it("shows empty state when the scope has no requests", async () => {
    vi.mocked(dayOffsApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    expect(await screen.findByText("Dam olish so‘rovi topilmadi")).toBeInTheDocument();
  });

  it("validates dates before creating a request", async () => {
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi so‘rov/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Boshlanish va tugash sanalari majburiy.")).toBeInTheDocument();
    expect(dayOffsApi.create).not.toHaveBeenCalled();
  });

  it("rejects an inverted date range", async () => {
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi so‘rov/ }));
    fireEvent.change(screen.getByLabelText("Boshlanish"), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText("Tugash"), { target: { value: "2026-12-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(
      await screen.findByText("Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas."),
    ).toBeInTheDocument();
    expect(dayOffsApi.create).not.toHaveBeenCalled();
  });

  it("creates a request for a chosen employee", async () => {
    vi.mocked(dayOffsApi.create).mockResolvedValue(REQUEST as never);
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getByRole("button", { name: /Yangi so‘rov/ }));
    fireEvent.change(screen.getByLabelText("Xodim"), { target: { value: "u-1" } });
    fireEvent.change(screen.getByLabelText("Boshlanish"), { target: { value: "2026-12-25" } });
    fireEvent.change(screen.getByLabelText("Tugash"), { target: { value: "2026-12-26" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    await waitFor(() => expect(dayOffsApi.create).toHaveBeenCalledTimes(1));
    expect(dayOffsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ employee: "u-1", start_date: "2026-12-25" }),
    );
    await waitFor(() => expect(toastMessages()).toContain("Dam olish so‘rovi yuborildi"));
  });

  it("approves a pending request after explicit confirmation", async () => {
    vi.mocked(dayOffsApi.act).mockResolvedValue({ ...REQUEST, status: "APPROVED" } as never);
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Tasdiqlash" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Tasdiqlash, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tasdiqlash" }));
    await waitFor(() => expect(dayOffsApi.act).toHaveBeenCalledWith("do-1", "approve"));
    await waitFor(() => expect(toastMessages()).toContain("Dam olish tasdiqlandi"));
  });

  it("rejects a pending request after explicit confirmation", async () => {
    vi.mocked(dayOffsApi.act).mockResolvedValue({ ...REQUEST, status: "REJECTED" } as never);
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Rad etish" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Rad etish, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Rad etish" }));
    await waitFor(() => expect(dayOffsApi.act).toHaveBeenCalledWith("do-1", "reject"));
  });

  it("surfaces review conflicts as an error toast", async () => {
    vi.mocked(dayOffsApi.act).mockRejectedValue(new Error("Overlap"));
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    fireEvent.click(screen.getAllByRole("button", { name: "Tasdiqlash" })[0]);
    const dialog = await screen.findByRole("dialog", { name: /Tasdiqlash, Aziz Karimov/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tasdiqlash" }));
    await waitFor(() => expect(toastMessages().some((m) => m.includes("Overlap"))).toBe(true));
  });

  it("shows a cancel action for approved requests only", async () => {
    vi.mocked(dayOffsApi.list).mockResolvedValue(
      paginated([{ ...REQUEST, status: "APPROVED" }]) as never,
    );
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    expect(screen.getAllByRole("button", { name: "Bekor qilish" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).toBeNull();
  });

  it("hides review actions from managers viewing non-pending requests", async () => {
    authenticate({ role: "MANAGER" }, ["b-1"]);
    vi.mocked(dayOffsApi.list).mockResolvedValue(
      paginated([{ ...REQUEST, status: "REJECTED" }]) as never,
    );
    renderWithProviders(<DayOffsPage />, { route: "/manager/day-offs" });
    await screen.findAllByText("Aziz Karimov");
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rad etish" })).toBeNull();
    expect(screen.queryByRole("button", { name: "O‘zgartirish" })).toBeNull();
  });

  it("surfaces list errors with a retry action", async () => {
    vi.mocked(dayOffsApi.list).mockRejectedValue(new Error("boom"));
    renderWithProviders(<DayOffsPage />, { route: "/owner/day-offs" });
    expect(await screen.findByRole("button", { name: /Qaytadan/ })).toBeInTheDocument();
  });
});

describe("my day-offs page", () => {
  it("lists the employee‘s own requests with status", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    expect(await screen.findAllByText("2026-12-20 dan 2026-12-22 gacha")).not.toHaveLength(0);
    expect(screen.getAllByText("Kutilmoqda").length).toBeGreaterThan(0);
    // Employee view never offers review controls.
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rad etish" })).toBeNull();
  });

  it("validates dates before submitting a self request", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    await screen.findAllByText("2026-12-20 dan 2026-12-22 gacha");
    fireEvent.click(screen.getByRole("button", { name: /Yangi so‘rov/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    expect(await screen.findByText("Boshlanish va tugash sanalari majburiy.")).toBeInTheDocument();
    expect(dayOffsApi.create).not.toHaveBeenCalled();
  });

  it("creates a self request without an employee field", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(dayOffsApi.create).mockResolvedValue(REQUEST as never);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    await screen.findAllByText("2026-12-20 dan 2026-12-22 gacha");
    fireEvent.click(screen.getByRole("button", { name: /Yangi so‘rov/ }));
    fireEvent.change(screen.getByLabelText("Boshlanish"), { target: { value: "2026-12-28" } });
    fireEvent.change(screen.getByLabelText("Tugash"), { target: { value: "2026-12-29" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    await waitFor(() => expect(dayOffsApi.create).toHaveBeenCalledTimes(1));
    expect(dayOffsApi.create).toHaveBeenCalledWith(
      expect.not.objectContaining({ employee: expect.anything() }),
    );
    await waitFor(() => expect(toastMessages()).toContain("Dam olish so‘rovi yuborildi"));
  });

  it("cancels an own request after confirmation", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(dayOffsApi.act).mockResolvedValue({ ...REQUEST, status: "CANCELLED" } as never);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    await screen.findAllByText("2026-12-20 dan 2026-12-22 gacha");
    fireEvent.click(screen.getAllByRole("button", { name: "Bekor qilish" })[0]);
    expect(await screen.findByText("So‘rovni bekor qilish")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ha, bekor qilish" }));
    await waitFor(() => expect(dayOffsApi.act).toHaveBeenCalledWith("do-1", "cancel"));
    await waitFor(() => expect(toastMessages()).toContain("So‘rov bekor qilindi"));
  });

  it("shows empty state when the employee has no requests", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    vi.mocked(dayOffsApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    expect(await screen.findByText("Hali so‘rovlar yo‘q")).toBeInTheDocument();
  });

  it("filters own requests by status", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    renderWithProviders(<MyDayOffsPage />, { route: "/employee/day-offs" });
    await screen.findAllByText("2026-12-20 dan 2026-12-22 gacha");
    fireEvent.change(screen.getByLabelText("Holat"), { target: { value: "APPROVED" } });
    await waitFor(() =>
      expect(dayOffsApi.list).toHaveBeenCalledWith(expect.objectContaining({ status: "APPROVED" })),
    );
  });
});
