/**Accessible modal and confirmation dialog built on native <dialog>.*/

import { AlertTriangle, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleClose() {
    onClose();
    // Return focus to the button that opened the dialog so keyboard flow continues.
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <dialog
      ref={ref}
      onClose={handleClose}
      onClick={(event) => {
        if (event.target === ref.current) handleClose();
      }}
      aria-label={title}
      className={cn(
        "max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-md overflow-y-auto overscroll-contain rounded-card border border-fog bg-card p-5 text-ink shadow-2 backdrop:bg-ink/40",
        className,
      )}
    >
      <div className="sticky top-0 z-10 -mx-5 -mt-5 mb-4 flex items-center justify-between gap-3 border-b border-fog bg-card px-5 py-4">
        <h2 className="text-sub">{title}</h2>
        <Button variant="ghost" size="icon" onClick={handleClose} aria-label="Yopish">
          <X size={20} />
        </Button>
      </div>
      {children}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Tasdiqlash",
  destructive = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="flex gap-3">
        <AlertTriangle
          size={20}
          className={destructive ? "mt-0.5 text-brand-600" : "mt-0.5 text-ink-600"}
        />
        <p className="text-base text-ink-600">{description}</p>
      </div>
      {children && <div className="mt-4">{children}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Bekor qilish
        </Button>
        <Button
          variant={destructive ? "primary" : "primary"}
          onClick={async () => {
            await onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
