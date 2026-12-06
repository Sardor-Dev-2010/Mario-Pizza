/**Employee panel layout: shared AppShell with a role-specific panel marker.*/

import { Outlet } from "react-router-dom";

import { AppShell } from "./AppShell";

export function EmployeeLayout() {
  return (
    <AppShell panel="employee">
      <Outlet />
    </AppShell>
  );
}
