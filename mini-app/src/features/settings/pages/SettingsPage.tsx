/**Profile and settings: read-only identity data, preferences, session logout.*/

import { Clock3, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { panelForRole } from "@/app/guards/panel";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { getTelegramContext } from "@/services/telegram";
import { NotificationPreferencesCard } from "../components/NotificationPreferencesCard";
import { ChangePasswordCard } from "../components/ChangePasswordCard";
import { ProfileEditCard } from "../components/ProfileEditCard";
import { TelegramLinkCard } from "../components/TelegramLinkCard";
import { EMPTY_TEXT, formatDateTime, initials } from "@/utils/format";

const linkButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-btn border border-fog bg-white px-5 font-semibold text-ink transition-colors duration-150 hover:bg-mist";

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
    <Page>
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
      {/* Linking is self-service for every role, on both the profile and settings views. */}
      <TelegramLinkCard />

      {showProfile && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound size={18} className="text-ink-600" aria-hidden="true" /> Profil
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 rounded-input bg-mist p-4">
                <span
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-pill bg-powder text-sub font-bold text-brand-700"
                >
                  {initials(user?.full_name ?? "")}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sub text-ink">{user?.full_name}</p>
                  <p className="truncate font-mono text-label text-ink-600">@{user?.username}</p>
                </div>
              </div>

              <dl className="divide-y divide-fog text-base">
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Rol</dt>
                  <dd>{user && <RoleBadge role={user.role} />}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Telegram</dt>
                  <dd className="truncate font-mono text-label">
                    {user?.telegram_username || EMPTY_TEXT}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Email</dt>
                  <dd className="truncate">{user?.email || EMPTY_TEXT}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-ink-600">Filiallar</dt>
                  <dd className="font-mono text-label tabular-nums">{branchIds.length}</dd>
                </div>
              </dl>

              <p className="flex items-start gap-2 rounded-input bg-ice p-3 text-caption text-ink-600">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Rol va filial ruxsatlari faqat server tomonidan boshqariladi.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-ink-600" aria-hidden="true" /> Sessiya
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="divide-y divide-fog text-base">
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-600">Muhit</dt>
                  <dd className="text-right">
                    {context.isTelegram ? "Telegram Mini App" : "Brauzer"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-600">Hisob yaratilgan</dt>
                  <dd className="font-mono text-label tabular-nums">
                    {formatDateTime(user?.date_joined)}
                  </dd>
                </div>
              </dl>

              <p className="flex gap-2 rounded-input bg-ice p-3 text-caption text-ink-600">
                <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Kirish telefon + parol orqali; Telegram Mini App rasmiy initData tasdiqlashidan
                  foydalanadi. Refresh token sessiyani yangi tab va qayta kirishda tiklash uchun
                  saqlanadi; faqat chiqish yoki sessiya tugashi tokenlarni tozalaydi.
                </span>
              </p>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {user && !isProfileView && (
                  <Link to={profileTarget} className={linkButton}>
                    Mening profilim
                  </Link>
                )}
                {isProfileView && (
                  <Link to="/employee/settings" className={linkButton}>
                    Bildirishnoma sozlamalari
                  </Link>
                )}
                <Link to={payrollTarget} className={linkButton}>
                  Mening maoshim
                </Link>
              </div>

              <Button
                variant="secondary"
                onClick={() => void logout().then(() => navigate("/login", { replace: true }))}
              >
                <LogOut size={18} aria-hidden="true" /> Chiqish
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {showProfile && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfileEditCard />
          <ChangePasswordCard />
        </div>
      )}
    </Page>
  );
}
