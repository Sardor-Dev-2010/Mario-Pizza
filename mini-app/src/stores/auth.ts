/**Authentication store. Client state only; backend remains authorization authority.*/

import { create } from "zustand";

import { authApi } from "@/services/api/auth";
import {
  clearTokens,
  getAccess,
  getRefresh,
  restoreTokens,
  setExpirationHandler,
  setTokens,
} from "@/services/api/session";
import { getInitData, isInsideTelegram } from "@/services/telegram";
import { queryClient } from "@/app/providers/queryClient";
import type { User } from "@/types/api";

type Status = "idle" | "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthState {
  user: User | null;
  branchIds: string[];
  status: Status;
  error: string | null;
  isTelegram: boolean;
  mustChangePassword: boolean;
  setMustChangePassword: (value: boolean) => void;
  login: () => Promise<boolean>;
  restore: () => Promise<boolean>;
  logout: () => Promise<void>;
  setUser: (user: User, branchIds: string[]) => void;
  expire: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  branchIds: [],
  status: "idle",
  error: null,
  isTelegram: isInsideTelegram(),
  mustChangePassword: false,
  setMustChangePassword: (value) => set({ mustChangePassword: value }),

  login: async () => {
    const initData = getInitData();
    if (!initData) {
      set({
        status: "error",
        error: "Telegram ma’lumotlari topilmadi. Ilovani Telegram ichida oching.",
      });
      return false;
    }
    set({ status: "loading", error: null });
    try {
      const result = await authApi.telegram(initData);
      setTokens(result.access, result.refresh);
      set({
        user: result.user,
        branchIds: result.branch_ids,
        status: "authenticated",
        error: null,
      });
      return true;
    } catch (error) {
      set({
        status: "error",
        error: error instanceof Error ? error.message : "Kirish amalga oshmadi.",
      });
      return false;
    }
  },

  restore: async () => {
    if (get().status === "authenticated") return true;
    if (!restoreTokens()) {
      set({ status: "unauthenticated" });
      return false;
    }
    set({ status: "loading" });
    try {
      if (!getAccess()) {
        const { coordinateRefresh } = await import("@/services/api/session");
        const refreshed = await coordinateRefresh();
        if (!refreshed) throw new Error("Sessiyani tiklab bo‘lmadi.");
      }
      const me = await authApi.me();
      set({ user: me.user, branchIds: me.branch_ids, status: "authenticated" });
      return true;
    } catch {
      // Keep shared tokens if another tab concurrently rotated them; only clear
      // when nothing usable remains in shared storage.
      if (!getRefresh()) clearTokens();
      set({ user: null, branchIds: [], status: "unauthenticated" });
      return false;
    }
  },

  logout: async () => {
    const refresh = getRefresh();
    try {
      if (refresh) await authApi.logout(refresh);
    } catch {
      // Local logout must still succeed when the network is unavailable.
    }
    clearTokens();
    queryClient.clear();
    set({ user: null, branchIds: [], status: "unauthenticated", error: null });
  },

  setUser: (user, branchIds) => set({ user, branchIds }),
  expire: () => {
    clearTokens();
    set({
      user: null,
      branchIds: [],
      status: "unauthenticated",
      error: "Sessiya tugadi. Qaytadan kiring.",
    });
  },
  clearError: () => set({ error: null }),
}));

// Keep refresh token available to logout without persisting it in component state.
setExpirationHandler(() => useAuthStore.getState().expire());
