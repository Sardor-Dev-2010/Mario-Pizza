/**JWT session state and single-flight refresh coordination.

Storage trade-off: the backend returns JWTs in JSON (no HttpOnly cookie support).
We keep the short-lived access token in memory only and the refresh token in
`sessionStorage`, which is cleared when the tab/webview closes. This is NOT XSS-proof;
it is the safest compatible option for a Telegram Mini App without backend cookie support.
No token is ever logged or placed in a URL.
*/

import { ApiError } from "@/types/api";

const ACCESS_KEY = "mpwt.access";
const REFRESH_KEY = "mpwt.refresh";

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshOperation: Promise<boolean> | null = null;
let onExpired: (() => void) | null = null;

export function setTokens(access: string, refresh?: string | null): void {
  accessToken = access;
  if (refresh !== undefined) {
    refreshToken = refresh;
    if (refresh) sessionStorage.setItem(REFRESH_KEY, refresh);
    else sessionStorage.removeItem(REFRESH_KEY);
  }
  sessionStorage.setItem(ACCESS_KEY, access);
}

export function getAccess(): string | null {
  return accessToken;
}

export function getRefresh(): string | null {
  return refreshToken ?? sessionStorage.getItem(REFRESH_KEY);
}

export function clearTokens(): void {
  accessToken = null;
  refreshToken = null;
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
}

/** Restore tokens after a full reload inside the same webview session. */
export function restoreTokens(): boolean {
  accessToken = sessionStorage.getItem(ACCESS_KEY);
  refreshToken = sessionStorage.getItem(REFRESH_KEY);
  return Boolean(accessToken && refreshToken);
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

async function performRefresh(): Promise<boolean> {
  const refresh = getRefresh();
  if (!refresh) return false;
  try {
    const response = await fetch(
      `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1"}/auth/refresh/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      },
    );
    if (!response.ok) throw new ApiError(response.status, await safeBody(response));
    const data = (await response.json()) as { access: string; refresh?: string };
    setTokens(data.access, data.refresh ?? refresh);
    return true;
  } catch {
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
