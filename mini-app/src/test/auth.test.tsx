/** Stage 18: authentication and session tests. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { getInitData, getTelegramContext } from "@/services/telegram";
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
    me: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
  },
}));

const contextMock = vi.mocked(getTelegramContext);
const initDataMock = vi.mocked(getInitData);
const telegramMock = vi.mocked(authApi.telegram);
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
  initDataMock.mockReturnValue("user=test&hash=abc");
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
    expect(screen.getByText(/telefon raqami va parolingiz/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Kirish/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Telegram orqali kirish/i }),
    ).not.toBeInTheDocument();
  });

  it("reports missing initData without inventing an identity", async () => {
    initDataMock.mockReturnValue(null);
    renderWithProviders(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: /Telegram orqali kirish/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Telegram ma’lumotlari topilmadi/i),
    );
    expect(telegramMock).not.toHaveBeenCalled();
  });

  it("logs in with raw initData and stores the authenticated user", async () => {
    telegramMock.mockResolvedValue({
      access: "access-token",
      refresh: "refresh-token",
      user: mockUser,
      branch_ids: ["b-1"],
    });
    renderWithProviders(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: /Telegram orqali kirish/i }));
    await waitFor(() => expect(useAuthStore.getState().status).toBe("authenticated"));
    expect(telegramMock).toHaveBeenCalledWith("user=test&hash=abc");
    expect(useAuthStore.getState().user?.full_name).toBe("Test Xodim");
  });

  it("shows a safe error when login fails", async () => {
    telegramMock.mockRejectedValue(new Error("Invalid signature"));
    renderWithProviders(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: /Telegram orqali kirish/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/Invalid signature/i));
    expect(useAuthStore.getState().status).toBe("error");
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
