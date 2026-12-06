/** Shared TanStack Query client instance. */

import { QueryClient } from "@tanstack/react-query";

import { isRetryable } from "@/services/api/client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => (isRetryable(error) ? failureCount < 2 : false),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: { retry: false },
  },
});
