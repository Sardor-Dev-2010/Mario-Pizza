/** Phase 5.4: notification preferences UI tests. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsPage } from "@/features/settings/pages/SettingsPage";
import { authApi } from "@/services/api/auth";
import { notificationsApi } from "@/services/api/notifications";
import { getTelegramContext } from "@/services/telegram";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/notifications", () => ({
  notificationsApi: { preferences: vi.fn(), updatePreference: vi.fn() },
}));
vi.mock("@/services/api/auth", () => ({
  authApi: { changePassword: vi.fn(), telegramLinkToken: vi.fn() },
}));
vi.mock("@/services/telegram", () => ({
  getTelegramContext: vi.fn(),
  getInitData: vi.fn(),
  initializeTelegram: vi.fn(),
  isInsideTelegram: vi.fn(() => true),
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate();
  vi.mocked(getTelegramContext).mockReturnValue({
    isTelegram: true,
    initDataRaw: "raw",
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    theme: { background: null, text: null, button: null },
  });
  vi.mocked(notificationsApi.preferences).mockResolvedValue([
    { id: "p-1", channel: "PUSH", is_enabled: false, created_at: "2026-01-01T00:00:00Z" },
  ] as never);
  vi.mocked(notificationsApi.updatePreference).mockResolvedValue({
    id: "p-1",
    channel: "PUSH",
    is_enabled: true,
    created_at: "2026-01-01T00:00:00Z",
  } as never);
});

describe("notification preferences", () => {
  it("loads current preferences from the API", async () => {
    renderWithProviders(<SettingsPage />);
    expect(await screen.findByText("Bildirishnoma sozlamalari")).toBeInTheDocument();
    const push = (await screen.findByLabelText(
      "Telegram / Push bildirishnomalari",
    )) as HTMLInputElement;
    await waitFor(() => expect(push.checked).toBe(false));
    expect(notificationsApi.preferences).toHaveBeenCalled();
  });

  it("saves a channel change through the backend", async () => {
    renderWithProviders(<SettingsPage />);
    const push = await screen.findByLabelText("Telegram / Push bildirishnomalari");
    fireEvent.click(push);
    await waitFor(() =>
      expect(notificationsApi.updatePreference).toHaveBeenCalledWith("PUSH", true),
    );
  });
});

describe("role-panel links", () => {
  it("routes a MANAGER profile and payroll links inside the Manager panel", async () => {
    authenticate({ role: "MANAGER" });
    renderWithProviders(<SettingsPage />, { route: "/manager/settings" });
    await screen.findByText("Bildirishnoma sozlamalari");
    expect(screen.getByRole("link", { name: "Mening profilim" })).toHaveAttribute(
      "href",
      `/manager/employees/${mockUser.id}`,
    );
    expect(screen.getByRole("link", { name: "Mening maoshim" })).toHaveAttribute(
      "href",
      "/manager/payroll",
    );
  });

  it("splits profile and settings content for employees without new routes", async () => {
    authenticate({ role: "EMPLOYEE" });
    const first = renderWithProviders(<SettingsPage />, { route: "/employee/profile" });
    expect(await screen.findByText("Sessiya")).toBeInTheDocument();
    expect(screen.queryByLabelText("Telegram / Push bildirishnomalari")).not.toBeInTheDocument();
    first.unmount();

    renderWithProviders(<SettingsPage />, { route: "/employee/settings" });
    expect(await screen.findByText("Bildirishnoma sozlamalari")).toBeInTheDocument();
    expect(screen.queryByText("Sessiya")).not.toBeInTheDocument();
  });
});

describe("password change", () => {
  it("submits the current and new password to the backend", async () => {
    vi.mocked(authApi.changePassword).mockResolvedValue({ detail: "ok" } as never);
    renderWithProviders(<SettingsPage />);

    fireEvent.change(await screen.findByLabelText("Joriy parol"), {
      target: { value: "OldPassword123" },
    });
    fireEvent.change(screen.getByLabelText("Yangi parol"), {
      target: { value: "NewPassword123" },
    });
    fireEvent.change(screen.getByLabelText("Yangi parolni tasdiqlang"), {
      target: { value: "NewPassword123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Parolni saqlash" }));

    await waitFor(() =>
      expect(authApi.changePassword).toHaveBeenCalledWith(
        "OldPassword123",
        "NewPassword123",
        "NewPassword123",
      ),
    );
  });

  it("blocks mismatched passwords before calling the API", async () => {
    renderWithProviders(<SettingsPage />);

    fireEvent.change(await screen.findByLabelText("Joriy parol"), {
      target: { value: "OldPassword123" },
    });
    fireEvent.change(screen.getByLabelText("Yangi parol"), {
      target: { value: "NewPassword123" },
    });
    fireEvent.change(screen.getByLabelText("Yangi parolni tasdiqlang"), {
      target: { value: "Different12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Parolni saqlash" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Parollar mos kelmadi.");
    expect(authApi.changePassword).not.toHaveBeenCalled();
  });
});

describe("telegram bot linking", () => {
  it("issues a one-time deep link for an unlinked account", async () => {
    authenticate({ ...mockUser, telegram_id: null });
    vi.mocked(authApi.telegramLinkToken).mockResolvedValue({
      token: "tok-1234567890",
      link_url: "https://t.me/MarioPizzaWorktimeBot?start=tok-1234567890",
      expires_at: "2026-12-20T00:00:00Z",
    } as never);
    renderWithProviders(<SettingsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Bog‘lash havolasini olish" }));

    await waitFor(() => expect(authApi.telegramLinkToken).toHaveBeenCalled());
    expect(
      await screen.findByRole("link", { name: /t\.me\/MarioPizzaWorktimeBot/ }),
    ).toHaveAttribute("href", "https://t.me/MarioPizzaWorktimeBot?start=tok-1234567890");
  });

  it("shows connected state when the user already has a Telegram id", async () => {
    const connected = { ...mockUser, telegram_id: 123456789 };
    authenticate(connected);
    renderWithProviders(<SettingsPage />);

    expect(await screen.findByText(/Telegram hisobi ulangan/)).toBeInTheDocument();
    expect(authApi.telegramLinkToken).not.toHaveBeenCalled();
  });
});
