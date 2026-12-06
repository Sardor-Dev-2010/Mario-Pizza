/** Shared test helpers for rendering with providers and resetting stores. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";

import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { useToastStore } from "@/stores/ui";
import type { User } from "@/types/api";

export const mockUser: User = {
  id: "user-1",
  username: "tg_123",
  telegram_id: 123,
  telegram_username: "testuser",
  full_name: "Test Xodim",
  email: null,
  role: "EMPLOYEE",
  is_active: true,
  date_joined: "2026-01-01T00:00:00Z",
};

export function resetStores(): void {
  useAuthStore.setState({ user: null, branchIds: [], status: "unauthenticated", error: null });
  useBranchStore.setState({ activeBranchId: null });
  useToastStore.setState({ toasts: [] });
}

export function authenticate(overrides: Partial<User> = {}, branchIds: string[] = ["b-1"]): void {
  useAuthStore.setState({
    user: { ...mockUser, ...overrides },
    branchIds,
    status: "authenticated",
    error: null,
  });
}

export function renderWithProviders(
  ui: ReactElement,
  options?: RenderOptions & { route?: string },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[options?.route ?? "/"]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(ui, { wrapper: Wrapper, ...options });
}
