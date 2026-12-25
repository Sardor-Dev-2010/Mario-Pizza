/**Native checkbox styled as a switch: keeps keyboard and form semantics.*/

import { cn } from "@/utils/cn";

export function Switch({
  id,
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  className,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /**Visible text beside the toggle.*/
  label: string;
  /**Accessible name when the visible text alone is ambiguous (e.g. "Yoqilgan").*/
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn("flex min-h-11 cursor-pointer items-center gap-3", className)}
    >
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-pill bg-fog transition-colors duration-brand",
          "after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-pill after:bg-white after:shadow-1 after:transition-transform after:duration-brand",
          "peer-checked:bg-indigo peer-checked:after:translate-x-5",
          "peer-focus-visible:ring-4 peer-focus-visible:ring-cornflower",
          "peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
        )}
      />
      <span className="text-label text-ink">{label}</span>
    </label>
  );
}
