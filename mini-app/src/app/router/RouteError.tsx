/**Friendly router error screen instead of React Router's technical default.
 *
 * The most common cause is a stale open tab after a new deployment: its hashed
 * chunks no longer exist. A reload picks up the fresh index.html.
 */

import { AlertCircle } from "lucide-react";

export function RouteError() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-card border border-fog bg-card p-6 text-center shadow-2">
        <AlertCircle size={32} className="mx-auto text-brand-600" aria-hidden="true" />
        <h1 className="mt-3 text-sub text-ink">Sahifa yuklanmadi</h1>
        <p className="mt-2 text-base text-ink-600">
          Ilova yangilangan bo‘lishi mumkin. Sahifani qayta yuklang.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center rounded-btn bg-indigo px-5 font-semibold text-white hover:bg-brand-600"
          >
            Qayta yuklash
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
          >
            Bosh sahifa
          </a>
        </div>
      </div>
    </main>
  );
}
