/**Owner panel shell: isolated sidebar + header around the outlet.*/

import { Outlet } from "react-router-dom";

import "./owner-layout.css";

import { ModuleTabs } from "./ModuleTabs";
import { OwnerHeader } from "./OwnerHeader";
import { OwnerSidebar } from "./OwnerSidebar";

export function OwnerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-indigo focus:px-4 focus:py-2 focus:text-white"
      >
        Asosiy mazmunga o‘tish
      </a>
      <OwnerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OwnerHeader />
        <main
          id="main"
          tabIndex={-1}
          data-panel="owner"
          className="pb-safe-8 mx-auto w-full max-w-page flex-1 px-4 pt-5 md:px-6"
        >
          <ModuleTabs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
