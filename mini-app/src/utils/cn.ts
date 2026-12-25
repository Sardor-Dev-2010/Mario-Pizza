import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Project font-size tokens (tailwind.config.ts): without this, tailwind-merge
// treats `text-label` as a text COLOR and drops it when a color such as
// `text-late` follows - every badge silently fell back to 16px.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "title",
            "title-sm",
            "sub",
            "lg",
            "base",
            "label",
            "caption",
            "stat",
            "hero",
            "metric",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
