/**JWT session state and single-flight refresh coordination.

Storage trade-off: the backend returns JWTs in JSON (no HttpOnly cookie support).
The short-lived access token stays in memory + `sessionStorage`; the refresh token
is also persisted in `localStorage` so a new tab can restore the session by
refreshing. This is NOT XSS-proof; it is the compatible web option until the
backend supports HttpOnly refresh cookies. No token is ever logged or placed in a URL.
*/

import { ApiError } from "@/types/api";

const ACCESS_KEY = "mpwt.access";
const REFRESH_KEY = "mpwt.refresh";
const PERSISTED_REFRESH_KEY = "mpwt.refresh.persisted";

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshOperation: Promise<boolean> | null = null;
let onExpired: (() => void) | null = null;

type StorageArea = "localStorage" | "sessionStorage";

function readStorage(area: StorageArea, key: string): string | null {
  try {
    return (globalThis[area] as Storage | undefined)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(area: StorageArea, key: string, value: string): void {
  try {
    (globalThis[area] as Storage | undefined)?.setItem(key, value);
  } catch {
    // Storage may be unavailable (privacy mode, non-browser); in-memory state still works.
  }
}

function dropStorage(area: StorageArea, key: string): void {
  try {
    (globalThis[area] as Storage | undefined)?.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export function setTokens(access: string, refresh?: string | null): void {
  accessToken = access;
  if (refresh !== undefined) {
    refreshToken = refresh;
    if (refresh) {
      writeStorage("sessionStorage", REFRESH_KEY, refresh);
      writeStorage("localStorage", PERSISTED_REFRESH_KEY, refresh);
    } else {
      dropStorage("sessionStorage", REFRESH_KEY);
      dropStorage("localStorage", PERSISTED_REFRESH_KEY);
    }
  }
  writeStorage("sessionStorage", ACCESS_KEY, access);
}

export function getAccess(): string | null {
  return accessToken;
}

export function getRefresh(): string | null {
  // Shared localStorage holds the latest rotated token across tabs; sessionStorage is a
  // per-tab fallback; in-memory state is the last resort. Always prefer fresher shared state.
  return (
    readStorage("localStorage", PERSISTED_REFRESH_KEY) ??
    readStorage("sessionStorage", REFRESH_KEY) ??
    refreshToken
  );
}

export function clearTokens(): void {
  accessToken = null;
  refreshToken = null;
  dropStorage("sessionStorage", ACCESS_KEY);
  dropStorage("sessionStorage", REFRESH_KEY);
  dropStorage("localStorage", PERSISTED_REFRESH_KEY);
}

/** Restore tokens after a full reload inside the same webview session. */
export function restoreTokens(): boolean {
  accessToken = readStorage("sessionStorage", ACCESS_KEY);
  refreshToken = getRefresh();
  // A refresh token alone is enough to restore: the caller can rotate it.
  return Boolean(refreshToken);
}

export function setExpirationHandler(handler: () => void): void {
  onExpired = handler;
}

export async function coordinateRefresh(): Promise<boolean> {
  if (!getRefresh()) return false;
  if (!refreshOperation) {
    refreshOperation = performRefresh().finally(() => {
      refreshOperation = null;
    });
  }
  return refreshOperation;
}

async function requestRefresh(refresh: string): Promise<{ access: string; refresh?: string }> {
  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"}/auth/refresh/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    },
  );
  if (!response.ok) throw new ApiError(response.status, await safeBody(response));
  return (await response.json()) as { access: string; refresh?: string };
}

async function performRefresh(): Promise<boolean> {
  const refresh = getRefresh();
  if (!refresh) return false;
  try {
    const data = await requestRefresh(refresh);
    setTokens(data.access, data.refresh ?? refresh);
    return true;
  } catch {
    // Multi-tab: another tab may have already rotated the shared refresh token.
    const latest = getRefresh();
    if (latest && latest !== refresh) {
      try {
        const data = await requestRefresh(latest);
        setTokens(data.access, data.refresh ?? latest);
        return true;
      } catch {
        // Fall through; check who currently owns the shared token.
      }
    }
    // Only clear shared state when no other tab has installed a fresher token.
    const currentPersisted = readStorage("localStorage", PERSISTED_REFRESH_KEY);
    const currentSession = readStorage("sessionStorage", REFRESH_KEY);
    const current = currentPersisted ?? currentSession ?? refreshToken;
    if (current && current !== refresh) {
      // Another tab rotated; keep the session alive for this caller's retry.
      return false;
    }
    clearTokens();
    onExpired?.();
    return false;
  }
}

async function safeBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return response.statusText;
  }
}
