/** Suspense fallback wrapper shared by route elements. */

import { RefreshCw } from "lucide-react";
import { Suspense, type ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";

/**Consistent, calm loading state shared by every lazy route.
 * Reserves roughly a viewport of space to avoid a layout jump on chunk load. */
export function Suspended({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 md:space-y-8" role="status" aria-live="polite">
          <div className="space-y-2">
            <div className="h-8 w-56 animate-pulse rounded-input bg-fog" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded-input bg-fog" />
          </div>
          <Card>
            <CardContent className="flex min-h-40 items-center justify-center gap-2 text-label text-ink-600">
              <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
              Yuklanmoqda…
            </CardContent>
          </Card>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
