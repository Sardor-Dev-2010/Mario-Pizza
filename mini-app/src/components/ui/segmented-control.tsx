/**Pressed-state filter group for mutually exclusive views (no tab semantics).*/

import { cn } from "@/utils/cn";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("inline-flex flex-wrap items-center gap-1 rounded-btn bg-mist p-1", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-input px-3 text-label font-semibold transition-colors duration-brand md:min-h-9",
              active ? "bg-white text-brand-600 shadow-1" : "text-ink-600 hover:text-ink",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className="rounded-pill bg-fog px-1.5 text-caption tabular-nums text-ink-600">
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
