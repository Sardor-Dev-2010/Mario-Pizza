/**Toast viewport and global error boundary.*/

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

import { useToastStore, type ToastKind } from "@/stores/ui";
import { cn } from "@/utils/cn";

const icons: Record<ToastKind, ReactNode> = {
  success: <CheckCircle2 size={18} aria-hidden="true" />,
  error: <AlertCircle size={18} aria-hidden="true" />,
  info: <Info size={18} aria-hidden="true" />,
};

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:items-end">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-btn bg-ink px-4 py-3 text-ice shadow-2"
          role={toast.kind === "error" ? "alert" : "status"}
        >
          <span className={cn("mt-0.5", toast.kind === "error" ? "text-cornflower" : "text-ice")}>
            {icons[toast.kind]}
          </span>
          <span className="flex-1 text-label">{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            aria-label="Bildirishnomani yopish"
            className="min-h-11 min-w-11 text-ice/70 hover:text-ice"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

interface BoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-card border border-fog bg-card p-6 text-center">
          <AlertCircle size={32} className="mx-auto text-brand-600" aria-hidden="true" />
          <h1 className="mt-3 text-sub text-ink">Ilovada xatolik yuz berdi</h1>
          <p className="mt-2 text-base text-ink-600">
            Sahifani qayta yuklang. Muammo davom etsa, biznes egasiga xabar bering.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex min-h-11 items-center rounded-btn bg-indigo px-5 font-semibold text-white hover:bg-brand-600"
          >
            Qayta yuklash
          </button>
        </div>
      </main>
    );
  }
}
