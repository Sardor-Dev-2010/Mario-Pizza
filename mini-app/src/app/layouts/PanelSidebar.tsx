/**Desktop sidebar shared by the owner and manager panels: expandable module
 * sections with their sub-pages, or a 72px icon rail below `lg` on the owner side.*/

import { LogOut } from "lucide-react";
import { useLocation } from "react-router-dom";

import { activeNavPath, navSectionsForRole } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/utils/cn";
import { initials } from "@/utils/format";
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
  const user = useAuthStore((s) => s.user);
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
      <div className="border-t border-fog p-3">
        <div className="flex items-center gap-2 px-2 py-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-powder text-label font-bold text-brand-700">
            {initials(user?.full_name ?? "")}
          </span>
          <div className={cn("min-w-0 flex-1", rail && "hidden lg:block")}>
            <p className="truncate text-label font-semibold text-ink">{user?.full_name}</p>
            <p className="truncate text-caption text-ink-600">
              {label.charAt(0).toUpperCase() + label.slice(1)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Chiqish"
            title="Chiqish"
            className={cn(
              "flex min-h-11 min-w-11 items-center justify-center rounded-btn text-ink-600 hover:bg-powder hover:text-ink",
              rail && "hidden lg:flex",
            )}
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
