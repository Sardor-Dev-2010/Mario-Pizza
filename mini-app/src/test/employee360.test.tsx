/**Phase 6 Module 1 — Employee 360 frontend tests.*/

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeDetailPage } from "@/features/employees/pages/EmployeeDetailPage";
import { EmployeesPage } from "@/features/employees/pages/EmployeesPage";
import { employeeApi } from "@/features/employees/api/employee.api";
import { branchesApi } from "@/services/api/branches";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useParams: () => ({ employeeId: "user-1" }) };
});

vi.mock("@/features/employees/api/employee.api", () => ({
  employeeApi: {
    list: vi.fn(),
    detail: vi.fn(),
    overview: vi.fn(),
    attendance: vi.fn(),
    shifts: vi.fn(),
    breaks: vi.fn(),
    productivity: vi.fn(),
    activity: vi.fn(),
    update: vi.fn(),
    status: vi.fn(),
    role: vi.fn(),
    uploadAvatar: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));

const directoryRow = {
  employee_id: mockUser.id,
  username: mockUser.username,
  full_name: "Doni Olimov",
  telegram_username: "doni",
  telegram_connected: true,
  email: null,
  role: "EMPLOYEE" as const,
  is_active: true,
  date_joined: mockUser.date_joined,
  branches: [{ id: "b-1", name: "Toshkent", role: "MEMBER" as const }],
  position: "Pitsa ustasi",
  employment_status: "ACTIVE" as const,
  latest_attendance_status: null,
  worked_minutes: "480.00",
};

const profile = {
  employee_id: mockUser.id,
  username: mockUser.username,
  full_name: "Doni Olimov",
  telegram_id: 123,
  telegram_username: "doni",
  telegram_connected: true,
  email: null,
  role: "EMPLOYEE" as const,
  is_active: true,
  date_joined: mockUser.date_joined,
  profile: {
    position: "Pitsa ustasi",
    hire_date: "2026-01-01",
    notes: "",
    phone: "+998900000001",
    employment_status: "ACTIVE" as const,
  },
  memberships: [
    {
      id: "m-1",
      branch_id: "b-1",
      branch_name: "Toshkent",
      role: "MEMBER",
      is_active: true,
    },
  ],
};

const overview = {
  date_from: "2026-12-01",
  date_to: "2026-12-05",
  worked_minutes: "480.00",
  worked_hours: "8.00",
  attendance_days: 1,
  late_arrivals: 1,
  late_minutes: "20.00",
  absence_count: 0,
  completed_shifts: 1,
  break_minutes: "30.00",
  average_worked_minutes: "480.00",
  has_data: true,
};

const paginated = <T,>(results: T[]) => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ ...mockUser, role: "MANAGER" });
  vi.mocked(branchesApi.list).mockResolvedValue([
    { id: "b-1", name: "Toshkent", timezone: "Asia/Tashkent", address: "", is_active: true },
  ] as never);
  vi.mocked(employeeApi.list).mockResolvedValue(paginated([directoryRow]) as never);
  vi.mocked(employeeApi.detail).mockResolvedValue(profile as never);
  vi.mocked(employeeApi.overview).mockResolvedValue(overview as never);
  vi.mocked(employeeApi.attendance).mockResolvedValue(paginated([]) as never);
  vi.mocked(employeeApi.shifts).mockResolvedValue(paginated([]) as never);
  vi.mocked(employeeApi.breaks).mockResolvedValue(paginated([]) as never);
  vi.mocked(employeeApi.productivity).mockResolvedValue(paginated([]) as never);
  vi.mocked(employeeApi.activity).mockResolvedValue([] as never);
  vi.mocked(employeeApi.update).mockResolvedValue(profile as never);
  vi.mocked(employeeApi.status).mockResolvedValue(profile as never);
});

describe("employee directory", () => {
  it("renders server data with filters and worked hours", async () => {
    renderWithProviders(<EmployeesPage />);
    expect((await screen.findAllByText("Doni Olimov")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Xodim qidirish")).toBeInTheDocument();
    expect(screen.getByLabelText("Filial")).toBeInTheDocument();
    // The directory page is role-specific; the role filter is intentionally
    // hidden there to keep managers out of the employee list.
    expect(screen.queryByLabelText("Rol")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Ish holati")).toBeInTheDocument();
    expect(employeeApi.list).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
  });

  it("shows empty state when the backend returns no rows", async () => {
    vi.mocked(employeeApi.list).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<EmployeesPage />);
    expect(await screen.findByText(/Xodim topilmadi/i)).toBeInTheDocument();
  });
});

describe("employee profile", () => {
  it("renders real overview metrics and all seven reference tabs for a manager", async () => {
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    expect((await screen.findAllByText("Doni Olimov")).length).toBeGreaterThan(0);
    for (const label of [
      "Davomat",
      "Statistika",
      "Hisobotlar",
      "Ish jadvali",
      "Tarix",
      "Xodim fayllari",
      "Vazifalar",
    ]) {
      expect(screen.getByRole("tab", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText("Davomat tarixi")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Statistika" }));
    expect(await screen.findByText("Davomat kunlari")).toBeInTheDocument();
    expect(screen.getByText("Unumdorlik")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Ish jadvali" }));
    expect(await screen.findByText("Smenalar tarixi")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Tarix" }));
    expect(await screen.findByText("Tanaffuslar tarixi")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Tahrirlash" })).toBeInTheDocument();
  });

  it("hides edit controls from employees", async () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    await screen.findByText("Doni Olimov");
    expect(screen.queryByRole("button", { name: "Tahrirlash" })).not.toBeInTheDocument();
  });

  it("shows an insufficient-data state when overview is empty", async () => {
    vi.mocked(employeeApi.overview).mockResolvedValue({ ...overview, has_data: false } as never);
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    await screen.findByText("Doni Olimov");
    fireEvent.click(screen.getByRole("tab", { name: "Statistika" }));
    expect(await screen.findByText(/yetarli ma’lumot yo‘q/i)).toBeInTheDocument();
  });

  it("validates the edit form and saves through the API", async () => {
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    fireEvent.click(await screen.findByRole("button", { name: "Tahrirlash" }));
    const dialog = await screen.findByRole("dialog");
    const nameInput = dialog.querySelector("#edit-full-name") as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.click(dialog.querySelector("button.bg-indigo") as HTMLButtonElement);
    expect(await screen.findByText(/kamida 2 belgi/i)).toBeInTheDocument();
    expect(employeeApi.update).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Doni Yangilangan" } });
    fireEvent.click(dialog.querySelector("button.bg-indigo") as HTMLButtonElement);
    await waitFor(() =>
      expect(employeeApi.update).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({ full_name: "Doni Yangilangan" }),
      ),
    );
  });

  it("confirms a status transition", async () => {
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    fireEvent.click(await screen.findByRole("button", { name: /Holatni o‘zgartirish/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(dialog.querySelector("#status-select") as HTMLSelectElement, {
      target: { value: "SUSPENDED" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "O‘zgartirish" }));
    await waitFor(() =>
      expect(employeeApi.status).toHaveBeenCalledWith(mockUser.id, "SUSPENDED", expect.any(String)),
    );
  });
});

describe("avatar upload", () => {
  it("sends the selected image to the backend", async () => {
    vi.mocked(employeeApi.uploadAvatar).mockResolvedValue(profile as never);
    renderWithProviders(<EmployeeDetailPage />, { route: "/employees/" });
    await screen.findByText("Doni Olimov");

    const input = screen.getByLabelText("Xodim rasmini yuklash");
    const file = new File(["hello"], "face.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() =>
      expect(employeeApi.uploadAvatar).toHaveBeenCalledWith(mockUser.id, expect.any(String)),
    );
  });
});
