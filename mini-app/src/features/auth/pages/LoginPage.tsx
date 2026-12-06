/**Telegram login page with explicit browser fallback.*/

import { AlertCircle, LogIn, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { panelForRole } from "@/app/guards/panel";
import { getTelegramContext } from "@/services/telegram";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const status = useAuthStore((s) => s.status);
  const setUser = useAuthStore((s) => s.setUser);
  const [devUsername, setDevUsername] = useState("");
  const [devPassword, setDevPassword] = useState("");
  const [devError, setDevError] = useState<string | null>(null);
  const devEnabled = import.meta.env["VITE_ENABLE_DEV_LOGIN"] === "true";
  const error = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const clearError = useAuthStore((s) => s.clearError);
  const context = getTelegramContext();
  const role = useAuthStore((s) => s.user?.role);
  const explicit = (location.state as { from?: string } | null)?.from;
  const target =
    explicit && explicit !== "/" ? explicit : role ? `/${panelForRole(role)}/dashboard` : "/";

  useEffect(() => {
    if (status === "authenticated") navigate(target, { replace: true });
  }, [status, navigate, target]);

  const handleLogin = async () => {
    clearError();
    if (await login()) navigate(target, { replace: true });
  };

  const handleDevLogin = async () => {
    setDevError(null);
    try {
      const result = await authApi.devLogin(devUsername, devPassword);
      setTokens(result.access, result.refresh);
      useAuthStore.setState({ status: "authenticated" });
      setUser(result.user, result.branch_ids);
      navigate(`/${panelForRole(result.user.role)}/dashboard`, { replace: true });
    } catch (error) {
      setDevError(error instanceof Error ? error.message : "Kirish amalga oshmadi.");
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <span className="wordmark">MARIO PIZZA</span>
        <h1 className="mt-4 text-[26px] font-bold leading-tight text-ink md:text-title">
          WorkTime ga kirish
        </h1>
        <p className="mt-2 text-base text-ink-600">
          Ish vaqti, davomat va smenalarni boshqarish uchun Telegram orqali tizimga kiring.
        </p>

        {context.isTelegram ? (
          <div className="mt-5 space-y-3">
            <div className="flex items-center gap-2 rounded-input border border-fog bg-white p-3 text-label text-ink-600">
              <ShieldCheck size={18} className="text-ok" />
              <span>Telegram Mini App muhiti aniqlangan</span>
            </div>
            <Button
              className="w-full"
              onClick={() => void handleLogin()}
              disabled={status === "loading"}
            >
              <LogIn size={18} /> {status === "loading" ? "Kirish…" : "Telegram orqali kirish"}
            </Button>
          </div>
        ) : (
          <div className="mt-5 rounded-input border border-fog bg-neutral-100 p-4" role="note">
            <p className="flex items-start gap-2 text-base text-ink-600">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-late" />
              <span>
                Siz oddiy brauzerdasiz. Bu yerda Telegram autentifikatsiyasi mavjud emas va
                demo-identifikator yaratilmaydi. Ilovani Telegram boti orqali oching.
              </span>
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 flex items-start gap-2 text-label text-brand-600" role="alert">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        {devEnabled && !context.isTelegram && (
          <div className="mt-5 space-y-3 rounded-input border border-fog bg-white p-4">
            <p className="text-label font-semibold text-ink">Development kirish</p>
            <p className="text-caption text-ink-600">
              Faqat lokal test uchun. Production da ochirilgan.
            </p>
            <div className="space-y-2">
              <input
                value={devUsername}
                onChange={(event) => setDevUsername(event.target.value)}
                placeholder="username"
                aria-label="Development username"
                className="min-h-11 w-full rounded-input border border-input bg-white px-3 text-base"
              />
              <input
                type="password"
                value={devPassword}
                onChange={(event) => setDevPassword(event.target.value)}
                placeholder="password"
                aria-label="Development password"
                className="min-h-11 w-full rounded-input border border-input bg-white px-3 text-base"
              />
            </div>
            {devError && (
              <p className="text-label text-brand-600" role="alert">
                {devError}
              </p>
            )}
            <Button className="w-full" onClick={() => void handleDevLogin()}>
              <LogIn size={18} /> Development kirish
            </Button>
          </div>
        )}
      </Card>
    </main>
  );
}
