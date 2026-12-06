/**Application-wide providers: query cache, session restore, error boundary, toasts.*/

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type PropsWithChildren } from "react";

import { ErrorBoundary, ToastViewport } from "@/components/feedback";
import { useAuthStore } from "@/stores/auth";
import { initializeTelegram } from "@/services/telegram";

import { queryClient } from "./queryClient";

export function AppProviders({ children }: PropsWithChildren) {
  const restore = useAuthStore((s) => s.restore);
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    initializeTelegram();
    if (status === "idle") void restore();
  }, [restore, status]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {children}
        <ToastViewport />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
