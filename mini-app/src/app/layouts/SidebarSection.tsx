/**One expandable module section for every panel's sidebar and mobile drawer.
 * The header link opens the module's landing page; the chevron reveals its sub-pages.
 * Rendering the module entry only in the header avoids "Xodimlar inside Xodimlar".*/

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { NavLink } from "react-router-dom";

import { moduleEntry, type NavSectionGroup } from "@/app/navigation";
import { cn } from "@/utils/cn";
import type { UserRole } from "@/types/api";

export function SidebarSection({
  role,
  group,
  activePath,
  /**Icon rail below `lg` on the owner sidebar; the manager sidebar is wide from `md`. */
  rail = false,
  /**Full-width drawer variant (always shows labels). */
  drawer = false,
}: {
  role: UserRole;
  group: NavSectionGroup;
  activePath: string | null;
  rail?: boolean;
  drawer?: boolean;
}) {
  const entry = moduleEntry(role, group);
  const isActive = group.items.some((item) => item.path === activePath);
  const panelId = useId();
  const [open, setOpen] = useState(isActive);
  useEffect(() => {
    if (isActive) setOpen(true);
  }, [isActive]);

  const subItems = group.items.filter((item) => item.path !== entry.path);

  return (
    <div className={cn("pt-1", drawer && "pt-2")}>
      <div className="flex items-center gap-1">
        <NavLink
          to={entry.path}
          end={entry.end}
          // In the icon rail the label is visually hidden, so the link needs an
          // explicit accessible name; title keeps it discoverable with a mouse.
          aria-label={rail && !drawer ? group.section : undefined}
          title={rail && !drawer ? group.section : undefined}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-1 items-center gap-3 rounded-input text-label font-semibold transition-colors",
            drawer
              ? "px-3"
              : rail
                ? "justify-center px-2 lg:justify-start lg:px-3"
                : "justify-start px-3",
            isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-powder",
          )}
        >
          <entry.icon size={20} strokeWidth={1.75} aria-hidden="true" />
          <span
            className={drawer ? "inline" : cn("truncate", rail ? "hidden lg:inline" : "inline")}
          >
            {group.section}
          </span>
        </NavLink>
        {subItems.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`${group.section} bo‘limini ${open ? "yopish" : "ochish"}`}
            onClick={() => setOpen((value) => !value)}
            className={cn(
              "flex min-h-11 min-w-11 items-center justify-center rounded-input text-ink-600 hover:bg-powder",
              rail && !drawer && "hidden lg:flex",
            )}
          >
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={cn("transition-transform duration-150", !open && "-rotate-90")}
            />
          </button>
        )}
      </div>
      {subItems.length > 0 && (
        <div
          id={panelId}
          className={cn(
            "mt-0.5 space-y-0.5 border-l border-fog pl-2",
            drawer ? "ml-5" : "ml-3",
            rail && !drawer && "hidden lg:block",
            !open && "hidden",
          )}
        >
          {subItems.map((item) => {
            const linkActive = item.path === activePath;
            return (
              <NavLink
                key={`${group.section}-${item.path}-${item.label}`}
                to={item.path}
                end
                aria-current={linkActive ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2 rounded-input px-2 text-caption font-semibold transition-colors",
                  linkActive ? "bg-white text-indigo" : "text-ink-600 hover:bg-powder",
                )}
              >
                <item.icon size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
