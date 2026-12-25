import { cva } from "class-variance-authority";

export const buttonVariants = cva(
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
        sm: "min-h-11 px-3 text-label",
        icon: "min-h-11 w-11 shrink-0 px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);
