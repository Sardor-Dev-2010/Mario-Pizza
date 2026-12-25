/**PHASE 23 stage 2: video onboarding fields + one-time password, no persistent secrets.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeOnboardingDialog } from "@/features/employees/components/EmployeeOnboardingDialog";
import {
  useChangeRole,
  useCreateEmployee,
  useInviteEmployee,
} from "@/features/employees/hooks/employee.queries";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/employees/hooks/employee.queries", () => ({
  useCreateEmployee: vi.fn(),
  useInviteEmployee: vi.fn(),
  useChangeRole: vi.fn(),
}));

// The dialog reads the branch currency policy to pre-empt salary rejections.
vi.mock("@/features/compensation/hooks/compensation.queries", () => ({
  useCompensationPolicy: vi.fn(() => ({ isSuccess: true, data: { currency: "UZS" } })),
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  vi.mocked(useChangeRole).mockReturnValue({
    mutateAsync: vi.fn(),
    reset: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useChangeRole>);
});

describe("EmployeeOnboardingDialog (Phase 23)", () => {
  it("matches video fields and shows generated temporary password once with copy; clears secrets", async () => {
    const createReset = vi.fn();
    const inviteReset = vi.fn();
    const createAsync = vi.fn().mockResolvedValue({
      employee_id: "u-1",
      temporary_password: "secret-once-123",
    });
    const inviteAsync = vi.fn().mockResolvedValue({ invitation_url: "https://x", raw_token: "r" });
    vi.mocked(useCreateEmployee).mockReturnValue({
      mutateAsync: createAsync,
      reset: createReset,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateEmployee>);
    vi.mocked(useInviteEmployee).mockReturnValue({
      mutateAsync: inviteAsync,
      reset: inviteReset,
      isPending: false,
    } as unknown as ReturnType<typeof useInviteEmployee>);
    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: clipboardWrite },
      configurable: true,
    });

    renderWithProviders(
      <EmployeeOnboardingDialog
        open
        onClose={() => {}}
        branches={[{ id: "b-1", name: "Markaziy" }]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Familiya"), { target: { value: "Karimov" } });
    fireEvent.change(screen.getByLabelText("Ism"), { target: { value: "Aziz" } });
    fireEvent.change(screen.getByLabelText("Telefon raqami"), {
      target: { value: "+998901112233" },
    });
    fireEvent.change(screen.getByLabelText("Qo‘shimcha raqam"), {
      target: { value: "+998907776655" },
    });
    fireEvent.change(screen.getByLabelText("Tug‘ilgan sana"), { target: { value: "1990-05-15" } });
    fireEvent.click(screen.getByRole("button", { name: "Xodim yaratish" }));

    expect(await screen.findByText("secret-once-123")).toBeInTheDocument();
    expect(screen.getByText(/faqat bir marta ko‘rsatiladi/i)).toBeInTheDocument();
    expect(screen.getByText(/Muddati 72 soat/i)).toBeInTheDocument();
    expect(screen.getAllByText(/birinchi kirishda doimiy parol/i).length).toBeGreaterThan(0);
    expect(createAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        full_name: "Karimov Aziz",
        phone: "+998901112233",
        additional_phone: "+998907776655",
        birth_date: "1990-05-15",
      }),
    );
    expect(createReset).toHaveBeenCalled();
    expect(inviteReset).toHaveBeenCalled();
    expect(typeof localStorage === "undefined" || localStorage.length === 0).toBe(true);
    expect(typeof sessionStorage === "undefined" || sessionStorage.length === 0).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Nusxalash/i }));
    await waitFor(() => expect(clipboardWrite).toHaveBeenCalledWith("secret-once-123"));
  });

  it("selects the first branch when the branch list arrives after mount", async () => {
    vi.mocked(useCreateEmployee).mockReturnValue({
      mutateAsync: vi.fn(),
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateEmployee>);
    vi.mocked(useInviteEmployee).mockReturnValue({
      mutateAsync: vi.fn(),
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useInviteEmployee>);
    const { rerender } = renderWithProviders(
      <EmployeeOnboardingDialog open onClose={() => {}} branches={[]} />,
    );
    expect(screen.getByLabelText("Taklif filiali")).toBeInTheDocument();

    rerender(
      <EmployeeOnboardingDialog
        open
        onClose={() => {}}
        branches={[{ id: "b-1", name: "Markaziy" }]}
      />,
    );

    await waitFor(() => expect(screen.getByLabelText("Taklif filiali")).toHaveValue("b-1"));
  });

  it("requires name, phone, branch", async () => {
    const createAsync = vi.fn();
    vi.mocked(useCreateEmployee).mockReturnValue({
      mutateAsync: createAsync,
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateEmployee>);
    vi.mocked(useInviteEmployee).mockReturnValue({
      mutateAsync: vi.fn(),
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useInviteEmployee>);
    renderWithProviders(
      <EmployeeOnboardingDialog open onClose={() => {}} branches={[{ id: "b-1", name: "B" }]} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Xodim yaratish" }));
    expect(createAsync).not.toHaveBeenCalled();
  });

  it("creates a manager by promoting the new user after creation", async () => {
    const createAsync = vi.fn().mockResolvedValue({
      employee_id: "u-manager",
      temporary_password: "manager-once",
    });
    const roleAsync = vi.fn().mockResolvedValue({ employee_id: "u-manager", role: "MANAGER" });
    vi.mocked(useCreateEmployee).mockReturnValue({
      mutateAsync: createAsync,
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateEmployee>);
    vi.mocked(useInviteEmployee).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ invitation_url: "https://x" }),
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useInviteEmployee>);
    vi.mocked(useChangeRole).mockReturnValue({
      mutateAsync: roleAsync,
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useChangeRole>);

    renderWithProviders(
      <EmployeeOnboardingDialog
        open
        onClose={() => {}}
        branches={[{ id: "b-1", name: "Markaziy" }]}
        role="MANAGER"
      />,
    );

    expect(screen.getByRole("dialog", { name: "Menejer qo‘shish" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Familiya"), { target: { value: "Test" } });
    fireEvent.change(screen.getByLabelText("Ism"), { target: { value: "Menejer" } });
    fireEvent.change(screen.getByLabelText("Telefon raqami"), {
      target: { value: "+998901112244" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Menejer yaratish" }));

    expect(await screen.findByText("manager-once")).toBeInTheDocument();
    expect(screen.getByText(/Menejer yaratildi/)).toBeInTheDocument();
    expect(screen.getByText(/Menejer o‘z telefon raqami/)).toBeInTheDocument();
    expect(roleAsync).toHaveBeenCalledWith({ id: "u-manager", role: "MANAGER" });
  });
});

describe("reference onboarding fields", () => {
  it("renders the video form fields and sends them in the create payload", async () => {
    const createAsync = vi.fn().mockResolvedValue({
      employee_id: "u-ref",
      temporary_password: "temp-ref-123",
    });
    vi.mocked(useCreateEmployee).mockReturnValue({
      mutateAsync: createAsync,
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useCreateEmployee>);
    vi.mocked(useInviteEmployee).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ invitation_url: "https://x" }),
      reset: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useInviteEmployee>);

    renderWithProviders(
      <EmployeeOnboardingDialog
        open
        onClose={() => {}}
        branches={[{ id: "b-1", name: "Markaziy" }]}
      />,
    );

    for (const label of [
      "Ishxona",
      "Bo‘lim",
      "Ish vaqti turlari",
      "Tushlik vaqti holati",
      "Maosh turi",
      "Jarima va bonuslar",
      "Dam olish kuni uchun maosh",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    fireEvent.change(screen.getByLabelText("Familiya"), { target: { value: "Karimov" } });
    fireEvent.change(screen.getByLabelText("Ism"), { target: { value: "Aziz" } });
    fireEvent.change(screen.getByLabelText("Telefon raqami"), {
      target: { value: "+998900000009" },
    });
    fireEvent.change(screen.getByLabelText("Ishxona"), {
      target: { value: "Kassa" },
    });
    fireEvent.change(screen.getByLabelText("Ish vaqti turlari"), {
      target: { value: "SHIFT" },
    });
    fireEvent.change(screen.getByLabelText("Tushlik vaqti holati"), {
      target: { value: "1_HOUR" },
    });
    fireEvent.change(screen.getByLabelText("Maosh turi"), {
      target: { value: "DAILY" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xodim yaratish" }));

    await waitFor(() => expect(createAsync).toHaveBeenCalled());
    const payload = createAsync.mock.calls[0][0];
    expect(payload).toMatchObject({
      workplace: "Kassa",
      work_schedule_type: "SHIFT",
      lunch_break: "1_HOUR",
      rest_day_pay_enabled: false,
    });
  });
});
