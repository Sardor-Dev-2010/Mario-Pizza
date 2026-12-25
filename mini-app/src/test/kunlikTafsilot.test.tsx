/**Phase 23 stage 4: Kunlik tafsilot day detail + no fabricated zeros.*/

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AttendancePage } from "@/features/attendance/pages/AttendancePage";
import { attendanceApi } from "@/services/api/attendance";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/attendance", () => ({
  attendanceApi: { calculations: vi.fn() },
}));

vi.mock("@/features/attendance/hooks/useAttendance", () => ({
  useAttendanceSummary: () => ({
    data: { record_id: "a-1", branch_id: "b-1", status: "CLOSED" },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  resolveAttendanceBranch: (
    summary: { record_id?: string | null; branch_id?: string | null } | undefined,
    active: string | null,
  ) =>
    summary?.record_id ? (summary.branch_id ?? active) : (active ?? summary?.branch_id ?? null),
}));

vi.mock("@/features/attendance/components/CheckInPanel", () => ({ CheckInPanel: () => null }));
vi.mock("@/features/attendance/components/BreakControl", () => ({ BreakControl: () => null }));
vi.mock("@/features/attendance/components/AttendanceHistory", () => ({
  AttendanceHistory: () => null,
}));
vi.mock("@/features/attendance/components/ExcuseRequestCard", () => ({
  ExcuseRequestCard: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
});

describe("Kunlik tafsilot", () => {
  it("shows scheduled/actual/late/penalty/advance/total/remaining + bonus", async () => {
    vi.mocked(attendanceApi.calculations).mockResolvedValue({
      worked_minutes: "420.00",
      paid_break_minutes: "30.00",
      late_minutes: "5.00",
      cross_midnight_minutes: "0.00",
      scheduled_minutes: "480.00",
      daily_base: "200000.00",
      bonus_total: "60000.00",
      penalty_total: "2083.33",
      advance_given: "50000.00",
      total: "257916.67",
      remaining: "207916.67",
    } as never);

    renderWithProviders(<AttendancePage />, { route: "/employee/attendance" });
    expect(await screen.findByText("Kunlik tafsilot")).toBeInTheDocument();
    expect(await screen.findByText("Jami ish vaqti")).toBeInTheDocument();
    expect(screen.getByText("Haqiqiy ish vaqti")).toBeInTheDocument();
    expect(screen.getByText("Kunlik asosiy haq")).toBeInTheDocument();
    expect(screen.getByText("Kech qolish")).toBeInTheDocument();
    expect(screen.getByText("Jarima summasi")).toBeInTheDocument();
    expect(screen.getByText("Berilgan avans")).toBeInTheDocument();
    expect(screen.getByText("Jami")).toBeInTheDocument();
    expect(screen.getByText("Qolgan")).toBeInTheDocument();
    expect(screen.getByText(/2\s*083[,.]33 UZS/)).toBeInTheDocument();
    expect(screen.getByText(/50\s*000 UZS/)).toBeInTheDocument();
  });

  it("renders missing financial data as unavailable, not zero", async () => {
    vi.mocked(attendanceApi.calculations).mockResolvedValue({
      worked_minutes: "0.00",
      paid_break_minutes: "0.00",
      late_minutes: "0.00",
      cross_midnight_minutes: "0.00",
      scheduled_minutes: "0.00",
      daily_base: null,
      bonus_total: "0.00",
      penalty_total: "0.00",
      advance_given: "0.00",
      total: null,
      remaining: null,
    } as never);
    renderWithProviders(<AttendancePage />, { route: "/employee/attendance" });
    expect(await screen.findByText("Kunlik tafsilot")).toBeInTheDocument();
    expect(await screen.findByText("Jarima summasi")).toBeInTheDocument();
    expect(screen.getAllByText("Ma’lumot yo‘q").length).toBeGreaterThan(0);
    // Real zero minutes/adjustments are shown as 0; only missing money fields are unavailable.
    expect(screen.getByText("Jarima summasi").nextElementSibling?.textContent).toContain("0 UZS");
    expect(screen.getByText("Qolgan").nextElementSibling?.textContent).not.toContain("0 UZS");
  });
});
