/**404 screen for paths that do not belong to any panel or legacy redirect.*/

import { Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { useAuthStore } from "@/stores/auth";

export function NotFoundPage() {
  const role = useAuthStore((s) => s.user?.role);
  const status = useAuthStore((s) => s.status);
  const home = status === "authenticated" && role ? `/${panelForRole(role)}/dashboard` : "/login";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-card border border-fog bg-card p-6 text-center shadow-2">
        <Compass size={32} className="mx-auto text-brand-600" aria-hidden="true" />
        <h1 className="mt-3 text-sub text-ink">Sahifa topilmadi</h1>
        <p className="mt-2 text-base text-ink-600">
          Siz ochmoqchi bo‘lgan bo‘lim mavjud emas yoki manzil xato kiritilgan.
        </p>
        <Link
          to={home}
          className="mt-5 inline-flex min-h-11 items-center rounded-btn bg-indigo px-5 font-semibold text-white hover:bg-brand-600"
        >
          Bosh sahifaga qaytish
        </Link>
      </div>
    </main>
  );
}
