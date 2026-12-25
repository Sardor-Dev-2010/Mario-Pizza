/**Card primitives following DESIGN.md (white surface, line border, 20px radius).*/

import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/utils/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-card border border-fog bg-card p-5 text-card-foreground shadow-1 md:p-6",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-3", className)} {...props} />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-sub text-ink", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-3", className)} {...props} />;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  neutral = false,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: "neutral" | "present" | "late" | "absent" | "brand";
  neutral?: boolean;
}) {
  const resolved = neutral ? "neutral" : tone;
  const toneClass = {
    neutral: "text-ink",
    present: "text-present",
    late: "text-late",
    absent: "text-absent",
    brand: "text-brand-600",
  }[resolved];
  // The icon sits in a tinted chip so a metric reads as one object, not as
  // stray glyphs beside a number.
  const iconClass = {
    neutral: "bg-brand-50 text-brand-600",
    present: "bg-present-bg text-present",
    late: "bg-late-bg text-late",
    absent: "bg-absent-bg text-absent",
    brand: "bg-brand-50 text-brand-600",
  }[resolved];
  return (
    <Card className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption text-ink-600">{label}</p>
          <div
            className={cn(
              "mt-1.5 break-words text-[22px] font-bold leading-tight tracking-[-0.02em] tabular-nums sm:text-metric md:text-stat",
              toneClass,
            )}
          >
            {value}
          </div>
          {hint && <p className="mt-1 text-caption text-ink-600">{hint}</p>}
        </div>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-input md:size-10",
              iconClass,
            )}
          >
            {icon}
          </span>
        )}
      </div>
    </Card>
  );
}
