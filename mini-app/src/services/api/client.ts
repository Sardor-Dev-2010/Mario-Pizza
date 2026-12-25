/**Centralized typed API client. No endpoint strings live in components.*/

import { ApiError, normalizeDetail, type ApiListParams } from "@/types/api";
import { localizeBackendMessage } from "@/utils/backendMessages";

import { coordinateRefresh, getAccess } from "./session";

export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: ApiListParams | Record<string, string | number | boolean | undefined | null>;
  anonymous?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function buildUrl(path: string, params?: RequestOptions["params"]): string {
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function request<T>(
  path: string,
  method: string,
  options: RequestOptions = {},
  skipAuth = false,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  if (options.signal)
    options.signal.addEventListener("abort", () => controller.abort(), { once: true });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (!skipAuth && !options.anonymous) {
    const token = getAccess();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(buildUrl(path, options.params), {
      ...options,
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const isPublicAuthPath =
      path.startsWith("/auth/login/") ||
      path.startsWith("/auth/telegram/") ||
      path.startsWith("/auth/refresh/") ||
      path.startsWith("/auth/dev-login/");
    if (response.status === 401 && !skipAuth && !options.anonymous && !isPublicAuthPath) {
      const refreshed = await coordinateRefresh();
      if (refreshed) {
        const retryHeaders = { ...headers, Authorization: `Bearer ${getAccess() ?? ""}` };
        const retry = await fetch(buildUrl(path, options.params), {
          ...options,
          method,
          headers: retryHeaders,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          signal: controller.signal,
        });
        return parseResponse<T>(retry);
      }
    }
    return parseResponse<T>(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(408, "So‘rov vaqti tugadi. Qaytadan urinib ko‘ring.");
    }
    throw new ApiError(0, "Tarmoq bilan aloqa yo‘q. Internetni tekshiring.");
  } finally {
    clearTimeout(timeout);
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail: unknown = response.statusText;
    try {
      const body: unknown = await response.json();
      detail =
        body && typeof body === "object" && "detail" in body
          ? (body as { detail: unknown }).detail
          : body;
    } catch {
      // keep status text
    }
    throw new ApiError(response.status, detail);
  }
  if (response.status === 204) return undefined as T;
  // Some endpoints legitimately answer 200 with an empty body (e.g. a missing
  // optional resource). response.json() would throw on those instead of
  // letting the caller treat the result as "no data".
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, "GET", options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, "POST", { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, "PATCH", { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, "PUT", { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, "DELETE", options),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const detail = normalizeDetail(error.detail);
    return detail ? localizeBackendMessage(detail) : error.message;
  }
  return error instanceof Error ? error.message : "Noma’lum xatolik yuz berdi.";
}

export function isRetryable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status !== 401 &&
    error.status !== 403 &&
    error.status !== 400 &&
    error.status !== 404 &&
    error.status !== 409
  );
}
