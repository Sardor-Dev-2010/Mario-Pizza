/**Accessible tooltip for icon-only controls: shown on hover and keyboard focus.
 * CSS-driven (group-hover / focus-within) so no event handlers are stolen from the
 * trigger; the description stays in the accessibility tree via aria-describedby.*/

import { cloneElement, useId, type ReactElement } from "react";

import { cn } from "@/utils/cn";

export function Tooltip({
  content,
  children,
  side = "right",
}: {
  content: string;
  children: ReactElement<{ "aria-describedby"?: string }>;
  side?: "right" | "top";
}) {
  const id = useId();
  return (
    <span className="group relative inline-flex">
      {cloneElement(children, { "aria-describedby": id })}
      <span
        role="tooltip"
        id={id}
        className={cn(
          "pointer-events-none absolute z-30 whitespace-nowrap rounded-input bg-ink px-2 py-1 text-caption text-ice opacity-0 shadow-2 transition-opacity duration-brand",
          "group-focus-within:opacity-100 group-hover:opacity-100",
          side === "right"
            ? "left-full top-1/2 ml-2 -translate-y-1/2"
            : "bottom-full left-1/2 mb-2 -translate-x-1/2",
        )}
      >
        {content}
      </span>
    </span>
  );
}
