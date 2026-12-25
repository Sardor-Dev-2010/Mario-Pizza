/** Stage 18: authentication and session tests. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { getTelegramContext } from "@/services/telegram";
import { useAuthStore } from "@/stores/auth";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { SettingsPage } from "@/features/settings/pages/SettingsPage";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/telegram", () => ({
  getTelegramContext: vi.fn(),
  getInitData: vi.fn(),
  initializeTelegram: vi.fn(),
  isInsideTelegram: vi.fn(() => true),
}));

vi.mock("@/services/api/auth", () => ({
  authApi: {
    telegram: vi.fn(),
    passwordLogin: vi.fn(),
    firstLoginChange: vi.fn(),
    me: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
  },
}));

const contextMock = vi.mocked(getTelegramContext);
const passwordLoginMock = vi.mocked(authApi.passwordLogin);
const logoutMock = vi.mocked(authApi.logout);

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  contextMock.mockReturnValue({
    isTelegram: true,
    initDataRaw: "user=test&hash=abc",
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    theme: { background: null, text: null, button: null },
  });
});

describe("authentication", () => {
  it("shows a browser fallback when Telegram is unavailable", () => {
    contextMock.mockReturnValue({
      isTelegram: false,
      initDataRaw: null,
      safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
      theme: { background: null, text: null, button: null },
    });
    renderWithProviders(<LoginPage />);
    expect(screen.getByText(/faqat Telegram Mini App ichida ishlaydi/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Kirish/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Parol")).not.toBeInTheDocument();
  });

  it("offers phone + password only for an explicitly enabled local test mode", () => {
    contextMock.mockReturnValue({
      isTelegram: false,
      initDataRaw: null,
      safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
      theme: { background: null, text: null, button: null },
    });
    vi.stubEnv("VITE_LOCAL_TEST_MODE", "true");
    renderWithProviders(<LoginPage />);

    expect(screen.getByLabelText("Telefon raqami")).toBeInTheDocument();
    expect(screen.getByLabelText("Parol")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Kirish/i })).toBeInTheDocument();
    expect(screen.queryByText(/faqat Telegram Mini App ichida ishlaydi/i)).toBeNull();
    vi.unstubAllEnvs();
  });

  it("disables login until a complete phone number is entered", () => {
    renderWithProviders(<LoginPage />);
    const button = screen.getByRole("button", { name: /Kirish/i });
    expect(button).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Telefon raqami"), { target: { value: "123" } });
    expect(button).toHaveProperty("disabled", true);
    expect(passwordLoginMock).not.toHaveBeenCalled();
  });

  it("shows a validation error instead of throwing for an invalid phone length", () => {
    renderWithProviders(<LoginPage />);
    const form = screen.getByLabelText("Telefon raqami").closest("form")!;
    fireEvent.change(screen.getByLabelText("Telefon raqami"), { target: { value: "123" } });
    fireEvent.change(screen.getByLabelText("Parol"), { target: { value: "StrongPass123!" } });
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent(/9 xonali raqam kiriting/i);
    expect(passwordLoginMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Telefon raqami"), {
      target: { value: "9000000012" },
    });
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent(/9 xonali raqam kiriting/i);
    expect(passwordLoginMock).not.toHaveBeenCalled();
  });

  it("logs in with phone and password and stores the user", async () => {
    passwordLoginMock.mockResolvedValue({
      access: "access-token",
      refresh: "refresh-token",
      user: mockUser,
      branch_ids: ["b-1"],
      restricted: false,
    });
    renderWithProviders(<LoginPage />);
    fireEvent.change(screen.getByLabelText("Telefon raqami"), { target: { value: "901234567" } });
    fireEvent.change(screen.getByLabelText("Parol"), { target: { value: "StrongPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: /Kirish/i }));
    await waitFor(() => expect(useAuthStore.getState().status).toBe("authenticated"));
    expect(passwordLoginMock).toHaveBeenCalledWith("+998901234567", "StrongPass123!");
    expect(useAuthStore.getState().user?.full_name).toBe("Test Xodim");
  });

  it("shows a safe error when password login fails", async () => {
    passwordLoginMock.mockRejectedValue(new Error("Invalid credentials"));
    renderWithProviders(<LoginPage />);
    fireEvent.change(screen.getByLabelText("Telefon raqami"), { target: { value: "901234567" } });
    fireEvent.change(screen.getByLabelText("Parol"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /Kirish/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Invalid credentials/i),
    );
  });

  it("clears the session on logout", async () => {
    authenticate();
    setTokens("access-token", "refresh-token");
    logoutMock.mockResolvedValue(undefined);
    renderWithProviders(<SettingsPage />);
    fireEvent.click(screen.getByRole("button", { name: /Chiqish/i }));
    await waitFor(() => expect(useAuthStore.getState().status).toBe("unauthenticated"));
    expect(logoutMock).toHaveBeenCalledWith("refresh-token");
    expect(useAuthStore.getState().user).toBeNull();
  });
});
