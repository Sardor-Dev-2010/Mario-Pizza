/**One collapsible navigation section shared by every panel and the mobile drawer.
 * The section holding the current page opens automatically; the icon rail always
 * shows its links because it has no room for the toggle.*/

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";

import { cn } from "@/utils/cn";

export function NavSectionGroup({
  title,
  children,
  /**Icon rail shows links without labels, so the toggle only exists from lg up.*/
  rail = false,
  /**True while one of this section's links is the current page.*/
  active = false,
  className,
}: {
  title: string;
  children: ReactNode;
  rail?: boolean;
  active?: boolean;
  className?: string;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  return (
    <div className={cn("pt-2", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 px-3 pb-1 text-left text-caption font-semibold text-ink-600 hover:text-ink",
          rail && "hidden lg:flex",
        )}
      >
        <span>{title}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={cn("transition-transform duration-150", !open && "-rotate-90")}
        />
      </button>
      {(open || rail) && (
        <div id={panelId} className="space-y-1">
          {children}
        </div>
      )}
    </div>
  );
}
