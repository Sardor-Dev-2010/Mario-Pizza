/**Owner panel layout: shared AppShell with a role-specific panel marker.*/

import { Outlet } from "react-router-dom";

import { AppShell } from "./AppShell";

export function OwnerLayout() {
  return (
    <AppShell panel="owner">
      <Outlet />
    </AppShell>
  );
}
