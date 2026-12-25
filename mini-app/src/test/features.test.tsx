/** Stage 18: feature rendering and interaction tests. */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeDashboard } from "@/features/dashboard/pages/EmployeeDashboard";
import { ManagerDashboard } from "@/features/dashboard/pages/ManagerDashboard";
import { ApprovalsPage } from "@/features/attendance/pages/ApprovalsPage";
import { EmployeesPage } from "@/features/employees/pages/EmployeesPage";
import { BranchesPage } from "@/features/branches/pages/BranchesPage";
import { ReportsPage } from "@/features/reports/pages/ReportsPage";
import { NotificationsPage } from "@/features/notifications/pages/NotificationsPage";
import { attendanceApi } from "@/services/api/attendance";
import { employeesApi } from "@/services/api/employees";
import { employeeApi } from "@/features/employees/api/employee.api";
import { branchesApi } from "@/services/api/branches";
import { productivityApi } from "@/services/api/productivity";
import { reportsApi } from "@/services/api/reports";
import { notificationsApi } from "@/services/api/notifications";
import { useBranchStore } from "@/stores/branch";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/attendance", () => ({
  attendanceApi: {
    summary: vi.fn(),
    records: vi.fn(),
    record: vi.fn(),
    pendingEvents: vi.fn(),
    checkIn: vi.fn(),
    checkOut: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    startBreak: vi.fn(),
    endBreak: vi.fn(),
    calculations: vi.fn(),
    excuseRequests: vi.fn(),
    createExcuseRequest: vi.fn(),
    cancelExcuseRequest: vi.fn(),
    reviewExcuseRequest: vi.fn(),
  },
}));
vi.mock("@/services/api/employees", () => ({
  employeesApi: { list: vi.fn(), detail: vi.fn(), update: vi.fn() },
}));
vi.mock("@/features/employees/api/employee.api", () => ({
  employeeApi: { list: vi.fn() },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));
vi.mock("@/services/api/productivity", () => ({
  productivityApi: { metrics: vi.fn(), results: vi.fn(), snapshots: vi.fn() },
}));
vi.mock("@/services/api/reports", () => ({
  reportsApi: {
    attendance: vi.fn(),
    teamDay: vi.fn(),
    lateness: vi.fn(),
    workedTime: vi.fn(),
    shiftCoverage: vi.fn(),
    productivity: vi.fn(),
  },
}));
vi.mock("@/services/api/notifications", () => ({
  notificationsApi: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    preferences: vi.fn(),
    updatePreference: vi.fn(),
  },
}));

const summary = {
  has_record: true,
  record_id: "r-1",
  status: "OPEN",
  work_date: "2026-12-05",
  shift_id: "s-1",
  shift_start: "2026-12-05T09:00:00Z",
  shift_end: "2026-12-05T18:00:00Z",
  check_in: "2026-12-05T09:00:00Z",
  check_out: null,
  check_in_pending: false,
  check_out_pending: false,
  worked_minutes: "120.00",
  late_minutes: "0.00",
  active_break: null,
  branch_id: "b-1",
  branch_name: "Toshkent",
  unread_notifications: 2,
  upcoming_shifts: 3,
  recent_attendance: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate();
  vi.mocked(attendanceApi.summary).mockResolvedValue(summary as never);
  vi.mocked(attendanceApi.records).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
  vi.mocked(attendanceApi.pendingEvents).mockResolvedValue([] as never);
  vi.mocked(attendanceApi.calculations).mockResolvedValue({
    worked_minutes: "120.00",
    paid_break_minutes: "0.00",
    late_minutes: "0.00",
    cross_midnight_minutes: "0.00",
    scheduled_minutes: "540.00",
  } as never);
  vi.mocked(productivityApi.results).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
  vi.mocked(employeesApi.list).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [{ ...mockUser, branch_ids: ["b-1"], membership_count: 1 }],
  } as never);
  vi.mocked(employeeApi.list).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        employee_id: mockUser.id,
        username: mockUser.username,
        full_name: "Test Xodim",
        telegram_username: "testuser",
        telegram_connected: true,
        email: null,
        role: "EMPLOYEE",
        is_active: true,
        date_joined: mockUser.date_joined,
        branches: [],
        position: "Pitsa ustasi",
        employment_status: "ACTIVE",
        latest_attendance_status: null,
        worked_minutes: "0.00",
      },
    ],
  } as never);
  vi.mocked(branchesApi.list).mockResolvedValue([
    {
      id: "b-1",
      name: "Toshkent",
      timezone: "Asia/Tashkent",
      address: "",
      is_active: true,
      employee_count: 5,
      geofence_count: 1,
    },
  ] as never);
  vi.mocked(reportsApi.attendance).mockResolvedValue({
    rows: [],
    date_from: "2026-12-01",
    date_to: "2026-12-05",
  } as never);
  vi.mocked(notificationsApi.list).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
  vi.mocked(notificationsApi.preferences).mockResolvedValue([] as never);
});

describe("feature rendering", () => {
  it("renders the employee dashboard with live summary data", async () => {
    renderWithProviders(<EmployeeDashboard />);
    expect(await screen.findByText(/Assalomu alaykum/i)).toBeInTheDocument();
    expect(screen.getByText("Toshkent")).toBeInTheDocument();
    expect(screen.getByText("Bugungi smena")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ketdim" })).toBeInTheDocument();
    expect(attendanceApi.summary).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Keyingi oy" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Oldingi oy" }));
    const now = new Date();
    const previous = new Date(now.getFullYear(), now.getMonth(), 0);
    const prefix = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}`;
    await waitFor(() =>
      expect(attendanceApi.records).toHaveBeenCalledWith(
        expect.objectContaining({
          date_from: `${prefix}-01`,
          date_to: `${prefix}-${previous.getDate()}`,
        }),
      ),
    );
  });

  it("renders the manager dashboard counters", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    vi.mocked(reportsApi.teamDay).mockResolvedValue({
      rows: [{ on_time: 2, late: 1, worked_minutes: 480 }],
    });
    renderWithProviders(<ManagerDashboard />);
    expect(await screen.findByText("Boshqaruv paneli")).toBeInTheDocument();
    expect(screen.getAllByText("Ishda").length).toBeGreaterThan(0);
  });

  it("renders the approval queue with GPS verification", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    vi.mocked(attendanceApi.pendingEvents).mockResolvedValue([
      {
        id: "e-1",
        record: "r-1",
        event_type: "CHECK_IN",
        status: "PENDING",
        occurred_at: "2026-12-05T09:00:00Z",
        latitude: "41.2995",
        longitude: "69.2401",
        gps_accuracy_meters: 20,
        gps_verified: true,
        distance_meters: "12.00",
        idempotency_key: "k",
        created_at: "2026-12-05T09:00:00Z",
        updated_at: "2026-12-05T09:00:00Z",
        employee_name: "Ali Valiyev",
        branch_name: "Toshkent",
      },
    ] as never);
    renderWithProviders(<ApprovalsPage />);
    expect(await screen.findByText("Ali Valiyev")).toBeInTheDocument();
    expect(screen.getByText("Joylashuv tasdiqlangan")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tasdiqlash/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("lists pending permission requests and approves them with a note", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    vi.mocked(attendanceApi.pendingEvents).mockResolvedValue([] as never);
    vi.mocked(attendanceApi.excuseRequests).mockResolvedValue({
      results: [
        {
          id: "x-1",
          employee: "u-1",
          employee_name: "Ali Valiyev",
          branch: "b-1",
          branch_name: "Toshkent",
          work_date: "2026-12-05",
          minutes: 15,
          reason: "Yo‘l tirbandligi",
          status: "PENDING",
          reviewed_by_name: null,
          reviewed_at: null,
          review_note: "",
          created_at: "2026-12-05T09:00:00Z",
        },
      ],
    } as never);
    vi.mocked(attendanceApi.reviewExcuseRequest).mockResolvedValue({} as never);
    renderWithProviders(<ApprovalsPage />);

    expect(await screen.findByText("Yo‘l tirbandligi")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Tasdiqlash$/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Izoh (ixtiyoriy)"), {
      target: { value: "Tasdiqlandi" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /^Tasdiqlash$/i }));

    await waitFor(() => expect(attendanceApi.reviewExcuseRequest).toHaveBeenCalled());
    expect(vi.mocked(attendanceApi.reviewExcuseRequest).mock.calls[0]).toEqual([
      "x-1",
      "APPROVED",
      "Tasdiqlandi",
    ]);
  });

  it("renders the employee list and search field", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    renderWithProviders(<EmployeesPage />);
    expect((await screen.findAllByText("Test Xodim")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Xodim qidirish")).toBeInTheDocument();
  });

  it("renders the owner manager directory with a manager-create action", async () => {
    authenticate({ ...mockUser, role: "OWNER" });
    renderWithProviders(<EmployeesPage initialRole="MANAGER" createRole="MANAGER" />);
    expect(screen.getByRole("heading", { name: "Menejerlar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menejer qo‘shish" })).toBeInTheDocument();
  });

  it("renders branch list with a valid branch selection", async () => {
    useBranchStore.setState({ activeBranchId: "b-1" });
    renderWithProviders(<BranchesPage />);
    expect((await screen.findAllByText("Toshkent")).length).toBeGreaterThan(0);
    expect(useBranchStore.getState().activeBranchId).toBe("b-1");
  });

  it("supports report filters and tabs", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    renderWithProviders(<ReportsPage />);
    expect(await screen.findByRole("tablist")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Kechikish" }));
    await waitFor(() => expect(reportsApi.lateness).toHaveBeenCalled());
    expect(screen.getByLabelText("Boshlanish")).toBeInTheDocument();
  });

  it("renders notifications with an empty state", async () => {
    renderWithProviders(<NotificationsPage />);
    expect(await screen.findByText(/Xabar yo‘q/)).toBeInTheDocument();
  });

  it("paginates older notifications", async () => {
    vi.mocked(notificationsApi.list).mockResolvedValue({
      count: 60,
      next: "http://api/?page=2",
      previous: null,
      results: [
        {
          id: "n-1",
          title: "Xabar",
          body: "",
          read_at: null,
          created_at: "2026-12-01T10:00:00Z",
          type_label: "Tizim",
        },
      ],
    } as never);
    renderWithProviders(<NotificationsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Keyingi" }));

    await waitFor(() =>
      expect(notificationsApi.list).toHaveBeenLastCalledWith({ page: 2, page_size: 50 }),
    );
  });
});
