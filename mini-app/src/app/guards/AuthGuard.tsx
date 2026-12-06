/**Route guards: UX protection only, never an authorization authority.*/

import { useEffect, type PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { EmptyState } from "@/components/ui/feedback";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import type { UserRole } from "@/types/api";

export function AuthGuard({ roles, children }: PropsWithChildren<{ roles?: UserRole[] }>) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const branchIds = useAuthStore((s) => s.branchIds);
  const sync = useBranchStore((s) => s.syncWithMemberships);
  const location = useLocation();

  useEffect(() => sync(branchIds), [branchIds, sync]);

  if (status === "idle" || status === "loading") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <span className="text-label text-ink-600">Sessiya tekshirilmoqda…</span>
      </div>
    );
  }
  if (status !== "authenticated" || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!branchIds.length && user.role !== "OWNER") {
    return (
      <div className="mx-auto max-w-xl py-10">
        <EmptyState
          title="Filialga biriktirilmagan"
          description="Hisobingiz hali filialga biriktirilmagan. Menejer yoki biznes egasi bilan bog‘laning."
          icon={<span className="text-4xl">◌</span>}
        />
      </div>
    );
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
