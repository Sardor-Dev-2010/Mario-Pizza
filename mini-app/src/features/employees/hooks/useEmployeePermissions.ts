import { isManagerRole, isOwnerRole } from "@/types/api";
/**Permission-derived UI flags for Employee 360 (UX only; backend is authoritative).*/

import { useAuthStore } from "@/stores/auth";

export function useEmployeePermissions() {
  const role = useAuthStore((s) => s.user?.role);
  return {
    canEdit: isManagerRole(role),
    canChangeRole: isOwnerRole(role),
  };
}
