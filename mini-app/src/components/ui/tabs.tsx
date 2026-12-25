/**Accessible tab strip. Panels stay in the page; this owns selection and keyboard flow.*/

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/utils/cn";

export interface TabItem {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export function Tabs({
  items,
  value,
  onChange,
  ariaLabel = "Bo‘limlar",
  idPrefix = "tab",
  className,
}: {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  /**Deterministic id prefix so callers can link a tab to its panel.*/
  idPrefix?: string;
  className?: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const enabled = items.filter((item) => !item.disabled);
  const focusable = items.some((item) => item.value === value && !item.disabled)
    ? value
    : enabled[0]?.value;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: TabItem) => {
    if (!enabled.length) return;
    const index = enabled.findIndex((item) => item.value === current.value);
    let nextIndex: number;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % enabled.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = enabled.length - 1;
    else return;
    event.preventDefault();
    const next = enabled[nextIndex];
    onChange(next.value);
    refs.current[next.value]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex flex-wrap items-center gap-1 rounded-btn border border-fog bg-white p-1",
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[item.value] = node;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.value}`}
            aria-controls={`${idPrefix}-panel-${item.value}`}
            aria-selected={selected}
            tabIndex={item.value === focusable ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, item)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-input px-3 text-label font-semibold transition-colors duration-brand",
              selected ? "bg-indigo text-white" : "text-ink-600 hover:bg-mist",
              item.disabled && "cursor-not-allowed opacity-50",
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
