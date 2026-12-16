import { cva, type VariantProps } from "class-variance-authority";
import { RefreshCw } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-btn px-5 text-[15px] font-semibold transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-cornflower disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "bg-indigo text-white hover:bg-brand-600 active:bg-brand-700 disabled:bg-fog disabled:text-ink-600",
        secondary: "border border-fog bg-white text-ink hover:bg-mist",
        ghost: "bg-transparent text-indigo hover:bg-mist",
        destructive: "bg-absent-bg text-absent hover:bg-absent hover:text-white active:opacity-90",
      },
      size: {
        default: "min-h-11",
        sm: "min-h-11 px-3 text-label md:min-h-9",
        icon: "min-h-11 w-11 shrink-0 px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /**Shows a spinner, sets aria-busy and blocks repeated submits.*/
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <RefreshCw size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
