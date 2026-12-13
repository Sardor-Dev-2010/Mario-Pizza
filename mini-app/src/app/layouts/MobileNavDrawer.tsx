/**Mobile navigation drawer. Replaces the truncated bottom tab bar on phones.*/

import { LogOut, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

import { activeNavPath, navSectionsForRole } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";
import type { UserRole } from "@/types/api";

import { NavSectionGroup } from "./NavSectionGroup";

const PANEL_LABEL: Record<UserRole, string> = {
  OWNER: "owner",
  MANAGER: "manager",
  EMPLOYEE: "employee",
};

export function MobileNavDrawer({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const sections = navSectionsForRole(role);
  const activePath = activeNavPath(
    location.pathname,
    sections.flatMap((group) => group.items),
  );

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function trapFocus(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab" || !drawerRef.current) return;
    const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Menyuni ochish"
        aria-expanded={open}
        aria-controls="panel-mobile-nav"
        onClick={() => setOpen(true)}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-btn text-ink hover:bg-mist"
      >
        <Menu size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-ink/40"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <aside
            ref={drawerRef}
            id="panel-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label={`${PANEL_LABEL[role]} menyusi`}
            onKeyDown={trapFocus}
            className="absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col border-r border-fog bg-mist shadow-2"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div>
                <span className="wordmark">MARIO PIZZA</span>
                <p className="mt-1 text-caption text-ink-600">WorkTime · {PANEL_LABEL[role]}</p>
              </div>
              <button
                ref={closeRef}
                type="button"
                aria-label="Menyuni yopish"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-btn text-ink hover:bg-powder"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <nav
              aria-label={`${PANEL_LABEL[role]} menyusi`}
              className="flex-1 overflow-y-auto px-3 pb-4"
            >
              {sections.map((group) => (
                <NavSectionGroup
                  key={group.section}
                  title={group.section}
                  className="pt-3"
                  active={group.items.some((item) => item.path === activePath)}
                >
                  {group.items.map(({ path, label, icon: Icon }) => (
                    <NavLink
                      key={`${group.section}-${path}-${label}`}
                      to={path}
                      end={path !== activePath}
                      className={({ isActive }) =>
                        `flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold ${
                          isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder"
                        }`
                      }
                    >
                      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </NavSectionGroup>
              ))}
            </nav>
            <div className="pb-safe border-t border-fog p-3">
              <div className="flex items-center gap-2 px-2">
                <span className="min-w-0 flex-1 truncate text-label text-ink-600">
                  {user?.full_name ?? ""}
                </span>
                <button
                  type="button"
                  aria-label="Chiqish"
                  onClick={() => void logout().then(() => navigate("/login"))}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-btn text-absent hover:bg-absent-bg"
                >
                  <LogOut size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
