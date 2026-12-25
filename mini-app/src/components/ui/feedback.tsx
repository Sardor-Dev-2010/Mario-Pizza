/**Loading, empty and error states shared by every feature.*/

import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/services/api/client";
import { cn } from "@/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("h-4 animate-pulse rounded-input bg-fog", className)} aria-hidden="true" />
  );
}

export function LoadingState({ label = "Yuklanmoqda…" }: { label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-label text-ink-600">
        <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-12 w-1/2" />
    </div>
  );
}

/**Row-shaped placeholder that keeps the table layout stable while loading.*/
export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-2" role="status" aria-label="Jadval yuklanmoqda">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-3 rounded-input border border-fog bg-card p-4">
          {Array.from({ length: columns }).map((_, columnIndex) => (
            <Skeleton key={columnIndex} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  bare = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  bare?: boolean;
}) {
  return (
    <div
      className={
        bare
          ? "flex flex-col items-center px-4 py-10 text-center"
          : "flex flex-col items-center rounded-card border border-fog bg-card px-6 py-12 text-center"
      }
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-input bg-brand-50 text-brand-600">
        {icon ?? <Inbox size={28} strokeWidth={1.75} aria-hidden="true" />}
      </div>
      <h2 className="mt-4 text-sub font-semibold text-ink">{title}</h2>
      <p className="mt-1 max-w-[50ch] text-base text-ink-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-card border border-absent/25 bg-absent-bg/60 p-5" role="alert">
      <div className="flex items-start gap-2.5 text-absent">
        <AlertCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="font-semibold">Ma’lumot yuklanmadi</h3>
          <p className="mt-1 text-base text-ink">{errorMessage(error)}</p>
          {onRetry && (
            <Button variant="secondary" className="mt-3" onClick={onRetry}>
              <RefreshCw size={16} aria-hidden="true" /> Qaytadan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PermissionDeniedState() {
  return (
    <EmptyState
      title="Ruxsat yo‘q"
      description="Bu bo‘limga kirish huquqingiz yo‘q. Menejer yoki biznes egasiga murojaat qiling."
      icon={<AlertCircle size={32} strokeWidth={1.75} aria-hidden="true" />}
    />
  );
}
