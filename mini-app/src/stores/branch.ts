/**Active branch selection. Validated against authenticated memberships only.*/

import { create } from "zustand";

const STORAGE_KEY = "mpwt.activeBranch";

interface BranchState {
  activeBranchId: string | null;
  setBranch: (id: string | null) => void;
  syncWithMemberships: (allowedIds: string[]) => void;
}

export const useBranchStore = create<BranchState>((set, get) => ({
  activeBranchId: (() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  })(),

  setBranch: (id) => {
    try {
      if (id) sessionStorage.setItem(STORAGE_KEY, id);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage may be unavailable in private webviews.
    }
    set({ activeBranchId: id });
  },

  syncWithMemberships: (allowedIds) => {
    const current = get().activeBranchId;
    if (current && allowedIds.includes(current)) return;
    const next = allowedIds[0] ?? null;
    try {
      if (next) sessionStorage.setItem(STORAGE_KEY, next);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ activeBranchId: next });
  },
}));
