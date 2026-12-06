/**Application layout: authenticated shell around routed pages.*/

import { Outlet } from "react-router-dom";

import { AppShell } from "./AppShell";

export function RootLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
