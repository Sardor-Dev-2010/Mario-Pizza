/**Manager panel shell: independent sidebar/header around outlet.*/

import { Outlet } from "react-router-dom";

import { ManagerHeader } from "./ManagerHeader";
import { PanelSidebar } from "./PanelSidebar";
import "./owner-layout.css";

export function ManagerLayout() {
  return (
    <div data-panel="manager" className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-indigo focus:px-4 focus:py-2 focus:text-white"
      >
        Asosiy mazmunga o‘tish
      </a>
      <PanelSidebar role="MANAGER" label="menejer" />
      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerHeader />
        <main
          id="main"
          tabIndex={-1}
          className="pb-safe-8 mx-auto w-full max-w-page flex-1 px-4 pt-5 md:px-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
