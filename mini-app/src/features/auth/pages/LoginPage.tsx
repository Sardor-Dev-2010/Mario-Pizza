/**Closed workforce login: phone + password, with mandatory first-login password setup.*/

import { AlertCircle, Eye, EyeOff, LogIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Info } from "lucide-react";
import { Input, Label } from "@/components/ui/input";
import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { getTelegramContext } from "@/services/telegram";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { normalizeUzPhone } from "@/utils/phone";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const status = useAuthStore((s) => s.status);
  const setUser = useAuthStore((s) => s.setUser);
  const setMustChangePassword = useAuthStore((s) => s.setMustChangePassword);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const role = useAuthStore((s) => s.user?.role);
  const inTelegram = getTelegramContext().isTelegram;
  const explicit = (location.state as { from?: string } | null)?.from;
  const target =
    explicit && explicit !== "/" ? explicit : role ? `/${panelForRole(role)}/dashboard` : "/";

  const [rawPhone, setRawPhone] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [setup, setSetup] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inflight = useRef(false);
  const localTestMode = import.meta.env.DEV && import.meta.env.VITE_LOCAL_TEST_MODE === "true";
  const loginAvailable = inTelegram || localTestMode;

  useEffect(() => {
    if (status === "authenticated" && !useAuthStore.getState().mustChangePassword) {
      navigate(target, { replace: true });
    }
  }, [status, navigate, target]);

  const finish = (nextRole: string, restricted: boolean) => {
    setMustChangePassword(restricted);
    if (restricted) {
      setSetup(true);
    } else {
      toast.success("Muvaffaqiyatli kirish.");
      navigate(`/${panelForRole(nextRole as "OWNER" | "MANAGER" | "EMPLOYEE")}/dashboard`, {
        replace: true,
      });
    }
  };

  const submitLogin = async () => {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setLocalError(null);
    clearError();
    try {
      const phone = normalizeUzPhone(rawPhone);
      const result = await authApi.passwordLogin(phone, password);
      setTokens(result.access, result.refresh);
      setUser(result.user, result.branch_ids);
      useAuthStore.setState({ status: "authenticated", error: null });
      finish(result.user.role, result.restricted);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Kirish amalga oshmadi.");
    } finally {
      setBusy(false);
      inflight.current = false;
    }
  };

  const submitSetup = async () => {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setLocalError(null);
    try {
      const result = await authApi.firstLoginChange(newPassword, confirm);
      setTokens(result.access, result.refresh);
      setMustChangePassword(false);
      toast.success("Doimiy parol o‘rnatildi.");
      navigate(`/${panelForRole(result.user.role)}/dashboard`, { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Parol saqlanmadi.");
    } finally {
      setBusy(false);
      inflight.current = false;
    }
  };

  // The web app is intentionally closed outside the official Telegram Mini App,
  // except for an explicitly enabled local development test surface.
  if (!loginAvailable) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
        <Card className="w-full max-w-md">
          <span className="wordmark">MARIO PIZZA</span>
          <h1 className="mt-4 text-[26px] font-bold leading-tight text-ink md:text-title">
            WorkTime ga kirish
          </h1>
          <div
            className="mt-5 rounded-input border border-fog bg-mist p-4 text-base text-ink-600"
            role="note"
          >
            <p className="flex items-start gap-2">
              <Info size={18} className="mt-0.5 shrink-0 text-indigo" />
              <span>
                Bu sahifa faqat Telegram Mini App ichida ishlaydi. Ilovani Mario Pizza WorkTime boti
                orqali oching.
              </span>
            </p>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <span className="wordmark">MARIO PIZZA</span>
        <h1 className="mt-4 text-[26px] font-bold leading-tight text-ink md:text-title">
          {setup ? "Yangi parol yarating" : "WorkTime ga kirish"}
        </h1>
        <p className="mt-2 text-base text-ink-600">
          {setup
            ? "Vaqtinchalik parolni doimiy parol bilan almashtiring."
            : "Telefon raqami va parolingiz bilan tizimga kiring."}
        </p>

        {setup ? (
          <div className="mt-5 space-y-3">
            <Label htmlFor="new-password">Yangi parol</Label>
            <Input
              id="new-password"
              type={visible ? "text" : "password"}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
            />
            <Label htmlFor="confirm-password">Parolni tasdiqlang</Label>
            <Input
              id="confirm-password"
              type={visible ? "text" : "password"}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="text-caption text-indigo"
              onClick={() => setVisible((value) => !value)}
            >
              {visible ? <EyeOff size={16} /> : <Eye size={16} />} Parolni ko‘rsatish
            </button>
            <p className="text-caption text-ink-600">
              Kamida 10 belgi, katta-kichik harf, raqam va maxsus belgi. Oddiy parollar qabul
              qilinmaydi.
            </p>
            <Button className="w-full" onClick={() => void submitSetup()} disabled={busy}>
              {busy ? "Saqlanmoqda…" : "Saqlash"}
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <Label htmlFor="phone">Telefon raqami</Label>
            <div className="flex items-center gap-2">
              <span className="rounded-input border border-fog bg-mist px-3 py-2 text-base text-ink">
                +998
              </span>
              <Input
                id="phone"
                inputMode="numeric"
                autoComplete="tel-national"
                value={rawPhone}
                maxLength={16}
                onChange={(event) =>
                  setRawPhone(event.target.value.replace(/[^0-9]/g, "").slice(0, 12))
                }
                placeholder="901234567"
                className="flex-1"
              />
            </div>
            <Label htmlFor="password">Parol</Label>
            <div className="relative">
              <Input
                id="password"
                type={visible ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                className="pr-12"
              />
              <button
                type="button"
                aria-label="Parolni ko‘rsatish"
                className="absolute right-3 top-3 text-ink-600"
                onClick={() => setVisible((value) => !value)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <Button
              className="w-full"
              onClick={() => void submitLogin()}
              disabled={busy || rawPhone.replace(/[^0-9]/g, "").length < 9}
            >
              <LogIn size={18} /> {busy ? "Kirish…" : "Kirish"}
            </Button>
          </div>
        )}

        {(localError || error) && (
          <p className="mt-4 flex items-start gap-2 text-label text-brand-600" role="alert">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {localError ?? error}
          </p>
        )}
      </Card>
    </main>
  );
}
