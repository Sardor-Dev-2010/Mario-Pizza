/** Shared TanStack Query client instance. */

import { QueryClient } from "@tanstack/react-query";

import { isRetryable } from "@/services/api/client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A stale roster is worse than one extra request: after a deploy or a
      // role change, an open Telegram tab kept showing old rows until the
      // 30s cache expired. Always refresh lists when a page mounts.
      staleTime: 0,
      gcTime: 5 * 60_000,
      refetchOnMount: "always",
      retry: (failureCount, error) => (isRetryable(error) ? failureCount < 2 : false),
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: { retry: false },
  },
});
