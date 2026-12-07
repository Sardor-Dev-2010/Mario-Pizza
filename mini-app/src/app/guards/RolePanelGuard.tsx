/**Role panel guard: UX-only. Backend remains the authority.*/

import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useAuthStore } from "@/stores/auth";
import { EmptyState } from "@/components/ui/feedback";

import { panelForRole, type Panel } from "./panel";

export function RolePanelGuard({ panel, children }: PropsWithChildren<{ panel: Panel }>) {
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.user?.role);
  const location = useLocation();

  if (status === "idle" || status === "loading") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <span className="text-label text-ink-600">Sessiya tekshirilmoqda…</span>
      </div>
    );
  }
  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  // Temporary-password sessions may only reach the first-login password setup.
  if (useAuthStore.getState().mustChangePassword) {
    return <Navigate to="/login" replace />;
  }
  if (panelForRole(role) !== panel) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <EmptyState
          title="Ruxsat yo‘q"
          description="Bu panel sizning profilingizga mos emas. O‘z panelingizga qaytadi."
        />
        <div className="mt-4 text-center">
          <Navigate to={`/${panelForRole(role)}/dashboard`} replace />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
