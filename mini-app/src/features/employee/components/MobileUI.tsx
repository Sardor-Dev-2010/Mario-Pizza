/**Reusable mobile-first building blocks for the employee panel.
 * Presentation only — every caller keeps its own data and mutations.
 */

import { ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

export function QuickGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

export function QuickTile({
  to,
  icon: Icon,
  label,
  hint,
  tone = "brand",
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  hint?: string;
  tone?: "brand" | "present" | "late" | "off";
}) {
  const iconTone = {
    brand: "bg-mist text-brand-600",
    present: "bg-present-bg text-present",
    late: "bg-late-bg text-late",
    off: "bg-off-bg text-ink-600",
  }[tone];
  return (
    <Link
      to={to}
      className="flex min-h-[92px] flex-col justify-between rounded-card border border-fog bg-card p-3.5 shadow-1 transition-colors duration-150 hover:bg-mist active:bg-powder"
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span
          aria-hidden="true"
          className={cn("grid size-10 shrink-0 place-items-center rounded-input", iconTone)}
        >
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <ChevronRight size={15} className="mt-1 shrink-0 text-ink-400" aria-hidden="true" />
      </span>
      <span className="mt-2 block text-label font-bold leading-tight text-ink">{label}</span>
      {hint && <span className="mt-0.5 block text-caption text-ink-600">{hint}</span>}
    </Link>
  );
}

/**Compact 2-up metric tile used on the home and money screens. */
export function StatTile({
  label,
  value,
  icon: Icon,
  tone = "ink",
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: "ink" | "brand" | "present" | "late" | "absent";
}) {
  const valueTone = {
    ink: "text-ink",
    brand: "text-brand-600",
    present: "text-present",
    late: "text-late",
    absent: "text-absent",
  }[tone];
  return (
    <div className="min-w-0 rounded-card border border-fog bg-card p-4 shadow-1">
      <div className="flex items-center gap-1.5 text-caption text-ink-600">
        {Icon && <Icon size={14} strokeWidth={1.75} aria-hidden="true" />}
        <span className="truncate">{label}</span>
      </div>
      <div className={cn("mt-1.5 break-words text-metric tabular-nums", valueTone)}>{value}</div>
    </div>
  );
}

/**Touch-friendly list row: leading icon, title/subtitle, trailing value/badge/action. */
export function DataRow({
  icon: Icon,
  title,
  subtitle,
  trailing,
  action,
  tone = "brand",
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  action?: ReactNode;
  tone?: "brand" | "present" | "late" | "off";
  className?: string;
}) {
  const iconTone = {
    brand: "bg-mist text-brand-600",
    present: "bg-present-bg text-present",
    late: "bg-late-bg text-late",
    off: "bg-off-bg text-ink-600",
  }[tone];
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-fog bg-card p-4 shadow-1",
        className,
      )}
    >
      {Icon && (
        <span
          aria-hidden="true"
          className={cn("grid size-10 shrink-0 place-items-center rounded-input", iconTone)}
        >
          <Icon size={19} strokeWidth={1.75} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="break-words text-base font-bold text-ink">{title}</div>
        {subtitle && <div className="mt-0.5 text-caption text-ink-600">{subtitle}</div>}
      </div>
      {(trailing || action) && (
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          {trailing}
          {action}
        </div>
      )}
    </li>
  );
}
