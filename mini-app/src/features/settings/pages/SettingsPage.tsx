/**Profile and settings: read-only identity data, preferences, session logout.*/

import { Clock3, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { panelForRole } from "@/app/guards/panel";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { useAuthStore } from "@/stores/auth";
import { getTelegramContext } from "@/services/telegram";
import { NotificationPreferencesCard } from "../components/NotificationPreferencesCard";
import { formatDateTime, EMPTY_TEXT } from "@/utils/format";
import { initials } from "@/utils/format";

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const branchIds = useAuthStore((s) => s.branchIds);
  const navigate = useNavigate();
  const location = useLocation();
  const context = getTelegramContext();
  const panel = panelForRole(user?.role);
  // Employee menu links to both pages; split their content without new routes.
  const isEmployee = panel === "employee";
  const isProfileView = isEmployee && location.pathname.endsWith("/profile");
  const isSettingsView = isEmployee && location.pathname.endsWith("/settings");
  const showProfile = !isSettingsView;
  const showPreferences = !isProfileView;
  const profileTarget =
    panel === "employee" ? "/employee/profile" : `/${panel}/employees/${user?.id ?? ""}`;
  const payrollTarget =
    panel === "employee"
      ? "/employee/compensation/me"
      : panel === "manager"
        ? "/manager/payroll"
        : "/owner/compensation/payroll";

  return (
    <section className="space-y-5">
      <PageHeader
        title={isProfileView ? "Profil" : isSettingsView ? "Sozlamalar" : "Profil va sozlamalar"}
        description={
          isProfileView
            ? "Shaxsiy ma’lumotlar va sessiya xavfsizligi."
            : isSettingsView
              ? "Bildirishnoma kanallari va ilova sozlamalari."
              : "Shaxsiy ma’lumotlar, sessiya va bildirishnomalar."
        }
      />

      {showPreferences && <NotificationPreferencesCard />}

      {showProfile && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Profil</CardTitle>
              <UserRound size={18} className="text-ink-600" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-pill bg-powder text-sub font-bold text-ink">
                  {initials(user?.full_name ?? "")}
                </span>
                <div>
                  <p className="text-sub text-ink">{user?.full_name}</p>
                  <p className="font-mono text-label text-ink-600">@{user?.username}</p>
                </div>
              </div>
              <dl className="mt-4 divide-y divide-fog text-base">
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Rol</dt>
                  <dd>{user && <RoleBadge role={user.role} />}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Telegram</dt>
                  <dd className="font-mono text-label">{user?.telegram_username || EMPTY_TEXT}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Email</dt>
                  <dd>{user?.email || EMPTY_TEXT}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Filiallar</dt>
                  <dd className="font-mono text-label">{branchIds.length}</dd>
                </div>
              </dl>
              <p className="mt-3 text-caption text-ink-600">
                Rol va filial ruxsatlari faqat server tomonidan boshqariladi.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sessiya</CardTitle>
              <ShieldCheck size={18} className="text-ink-600" />
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-fog text-base">
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-600">Muhit</dt>
                  <dd>
                    {context.isTelegram ? "Telegram Mini App" : "Brauzer (autentifikatsiyasiz)"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-600">Qo‘shilgan</dt>
                  <dd>{formatDateTime(user?.date_joined)}</dd>
                </div>
              </dl>
              <p className="mt-3 flex gap-2 rounded-btn bg-ice p-3 text-caption text-ink-600">
                <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Kirish telefon + parol orqali; Telegram Mini App rasmiy initData tasdiqlashidan
                  foydalanadi. Refresh token sessiyani yangi tab va qayta kirishda tiklash uchun
                  saqlanadi; faqat chiqish yoki sessiya tugashi tokenlarni tozalaydi.
                </span>
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {user && !isProfileView && (
                  <Link
                    to={profileTarget}
                    className="inline-flex min-h-11 items-center justify-center rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
                  >
                    Mening profilim
                  </Link>
                )}
                {isProfileView && (
                  <Link
                    to="/employee/settings"
                    className="inline-flex min-h-11 items-center justify-center rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
                  >
                    Bildirishnoma sozlamalari
                  </Link>
                )}
                <Link
                  to={payrollTarget}
                  className="inline-flex min-h-11 items-center justify-center rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
                >
                  Mening maoshim
                </Link>
              </div>
              <Button
                className="mt-4"
                onClick={() => void logout().then(() => navigate("/login", { replace: true }))}
              >
                <LogOut size={18} /> Chiqish
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
