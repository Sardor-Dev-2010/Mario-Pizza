/**PHASE 23 stage 2: video onboarding fields + one-time password, no persistent secrets.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeOnboardingDialog } from "@/features/employees/components/EmployeeOnboardingDialog";
import { useCreateEmployee, useInviteEmployee } from "@/features/employees/hooks/employee.queries";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/employees/hooks/employee.queries", () => ({
  useCreateEmployee: vi.fn(),
  useInviteEmployee: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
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

    fireEvent.change(screen.getByLabelText("Ism va familiya"), {
      target: { value: "Aziz Karimov" },
    });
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
        full_name: "Aziz Karimov",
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
});
