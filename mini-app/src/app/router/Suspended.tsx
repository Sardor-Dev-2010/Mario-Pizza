/** Suspense fallback wrapper shared by route elements. */

import { Suspense, type ReactNode } from "react";

export function Suspended({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-label text-ink-600" role="status">
          Yuklanmoqda…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
