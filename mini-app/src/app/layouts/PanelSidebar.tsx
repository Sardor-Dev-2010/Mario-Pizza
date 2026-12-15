/**Desktop sidebar shared by the owner and manager panels: expandable module
 * sections with their sub-pages, or a 72px icon rail below `lg` on the owner side.*/

import { LogOut } from "lucide-react";
import { useLocation } from "react-router-dom";

import { activeNavPath, navSectionsForRole } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/utils/cn";
import type { UserRole } from "@/types/api";

import { SidebarSection } from "./SidebarSection";

export function PanelSidebar({
  role,
  label,
  rail = false,
}: {
  role: UserRole;
  /**Panel name in the caption and the nav's accessible name, e.g. "owner". */
  label: string;
  rail?: boolean;
}) {
  const logout = useAuthStore((s) => s.logout);
  const { pathname } = useLocation();
  const groups = navSectionsForRole(role);
  const activePath = activeNavPath(
    pathname,
    groups.flatMap((group) => group.items),
  );

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-fog bg-mist md:sticky md:top-0 md:flex md:h-dvh md:min-h-dvh md:flex-col md:self-start",
        rail ? "w-[72px] lg:w-[248px]" : "w-[248px]",
      )}
    >
      <div className={cn("py-5", rail ? "px-3 lg:px-5" : "px-5")}>
        {rail ? (
          <>
            <span className="wordmark hidden lg:inline">MARIO PIZZA</span>
            <span className="wordmark lg:hidden" aria-label="Mario Pizza">
              MP
            </span>
          </>
        ) : (
          <span className="wordmark">MARIO PIZZA</span>
        )}
        <p className={cn("mt-1 text-caption text-ink-600", rail && "hidden lg:block")}>
          WorkTime · {label}
        </p>
      </div>
      <nav
        aria-label={`${label.charAt(0).toUpperCase()}${label.slice(1)} menyusi`}
        className={cn("flex-1 space-y-1 overflow-y-auto pb-3", rail ? "px-2 lg:px-3" : "px-3")}
      >
        {groups.map((group) => (
          <SidebarSection
            key={group.section}
            role={role}
            group={group}
            activePath={activePath}
            rail={rail}
          />
        ))}
      </nav>
      <button
        type="button"
        onClick={() => void logout()}
        aria-label="Chiqish"
        title="Chiqish"
        className="m-3 flex min-h-11 items-center justify-center gap-2 rounded-btn text-label font-semibold text-ink hover:bg-powder"
      >
        <LogOut size={18} aria-hidden="true" />
        <span className={rail ? "hidden lg:inline" : "inline"}>Chiqish</span>
      </button>
    </aside>
  );
}
