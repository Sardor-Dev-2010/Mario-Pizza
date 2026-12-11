/**Owner panel shell: isolated sidebar + header around the outlet.*/

import { Outlet } from "react-router-dom";

import { OwnerHeader } from "./OwnerHeader";
import { OwnerSidebar } from "./OwnerSidebar";

export function OwnerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <OwnerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OwnerHeader />
        <main id="main" className="mx-auto w-full max-w-page flex-1 px-4 pb-8 pt-5 md:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
