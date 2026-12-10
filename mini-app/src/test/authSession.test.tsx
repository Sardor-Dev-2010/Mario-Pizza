import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearTokens,
  coordinateRefresh,
  getAccess,
  getRefresh,
  restoreTokens,
  setTokens,
} from "@/services/api/session";
import { resetStores } from "./helpers";

const REFRESH_KEY = "mpwt.refresh.persisted";
const SESSION_REFRESH_KEY = "mpwt.refresh";
const ACCESS_KEY = "mpwt.access";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, String(value)),
  };
}

describe("persistent web session", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    vi.stubGlobal("sessionStorage", memoryStorage());
    localStorage.clear();
    sessionStorage.clear();
    resetStores();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("keeps a refresh token in localStorage so a new tab can restore the session", () => {
    setTokens("access-1", "refresh-1");
    expect(localStorage.getItem(REFRESH_KEY)).toBe("refresh-1");

    sessionStorage.clear();

    expect(restoreTokens()).toBe(true);
    expect(getRefresh()).toBe("refresh-1");
    expect(getAccess()).toBeNull();
  });

  it("prefers the freshest shared refresh token across tabs", () => {
    sessionStorage.setItem(SESSION_REFRESH_KEY, "stale-tab-token");
    localStorage.setItem(REFRESH_KEY, "shared-rotated-token");

    expect(getRefresh()).toBe("shared-rotated-token");
  });

  it("retries refresh once when another tab concurrently rotated the shared token", async () => {
    setTokens("access-0", "refresh-0");

    const calls: Array<{ refresh: string }> = [];
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { refresh: string };
      calls.push(body);
      if (calls.length === 1) {
        // Another tab wins the rotation race before this request is rejected.
        localStorage.setItem(REFRESH_KEY, "refresh-1");
        return { ok: false, status: 401, statusText: "Unauthorized", json: async () => ({}) };
      }
      expect(body.refresh).toBe("refresh-1");
      return {
        ok: true,
        status: 200,
        json: async () => ({ access: "access-1", refresh: "refresh-2" }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const restored = await coordinateRefresh();

    expect(restored).toBe(true);
    expect(calls[0]?.refresh).toBe("refresh-0");
    expect(calls[1]?.refresh).toBe("refresh-1");
    expect(localStorage.getItem(REFRESH_KEY)).toBe("refresh-2");
  });

  it("removes the persisted refresh token on logout", () => {
    setTokens("access-1", "refresh-1");
    clearTokens();

    expect(localStorage.getItem(REFRESH_KEY)).toBeNull();
    expect(sessionStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(getRefresh()).toBeNull();
  });
});
