/**Owner-only sidebar. Uses grouped navigation shared with the mobile drawer.*/

import { LogOut } from "lucide-react";
import { NavLink } from "react-router-dom";

import { navSectionsForRole } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";

export function OwnerSidebar() {
  const logout = useAuthStore((s) => s.logout);
  return (
    <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-mist md:flex md:h-dvh md:min-h-dvh md:flex-col">
      <div className="px-5 py-5">
        <span className="wordmark">MARIO PIZZA</span>
        <p className="mt-1 text-caption text-ink-600">WorkTime · owner</p>
      </div>
      <nav aria-label="Owner menyusi" className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        {navSectionsForRole("OWNER").map((group) => (
          <div key={group.section} className="pt-2">
            <p className="px-3 pb-1 text-caption font-semibold text-ink-600">{group.section}</p>
            <div className="space-y-1">
              {group.items.map(({ path, label, icon: Icon }) => (
                <NavLink
                  key={`${group.section}-${path}-${label}`}
                  to={path}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold transition-colors ${
                      isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
                    }`
                  }
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" /> {label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <button
        type="button"
        onClick={() => void logout()}
        className="m-3 flex min-h-11 items-center justify-center gap-2 rounded-btn text-label font-semibold text-red-500 hover:bg-powder"
      >
        <LogOut size={18} aria-hidden="true" /> Chiqish
      </button>
    </aside>
  );
}
