import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/utils/cn";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-btn px-5 text-[15px] font-semibold transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-cornflower disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "bg-indigo text-white hover:bg-brand-600 active:bg-brand-700 disabled:bg-fog disabled:text-ink-600",
        secondary: "border border-fog bg-white text-ink hover:bg-mist",
        ghost: "bg-transparent text-indigo hover:bg-mist",
      },
      size: {
        default: "",
        icon: "w-11 shrink-0 px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
