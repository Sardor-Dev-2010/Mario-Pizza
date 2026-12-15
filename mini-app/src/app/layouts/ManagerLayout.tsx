/**Manager panel shell: independent sidebar/header around outlet.*/

import { Outlet } from "react-router-dom";

import { ManagerHeader } from "./ManagerHeader";
import { ModuleTabs } from "./ModuleTabs";
import { PanelSidebar } from "./PanelSidebar";

export function ManagerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <PanelSidebar role="MANAGER" label="manager" />
      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerHeader />
        <main id="main" className="pb-safe-8 mx-auto w-full max-w-page flex-1 px-4 pt-5 md:px-6">
          <ModuleTabs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
