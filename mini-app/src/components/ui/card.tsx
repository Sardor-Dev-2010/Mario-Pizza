/**Card primitives following DESIGN.md (white surface, line border, 20px radius).*/

import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/utils/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-card border border-fog bg-card p-5 text-card-foreground shadow-1 md:p-[22px]",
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
  return <h2 className={cn("text-sub text-ink md:text-[20px]", className)} {...props} />;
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
  const toneClass = {
    neutral: "text-ink",
    present: "text-ok",
    late: "text-late",
    absent: "text-brand-600",
    brand: "text-brand-600",
  }[neutral ? "neutral" : tone];
  return (
    <Card className="min-w-0">
      <div className="flex items-center gap-2 text-caption text-ink-600">
        {icon}
        <span>{label}</span>
      </div>
      <div className={cn("mt-2 text-stat tabular-nums", toneClass)}>{value}</div>
      {hint && <p className="mt-1 text-caption text-ink-600">{hint}</p>}
    </Card>
  );
}
