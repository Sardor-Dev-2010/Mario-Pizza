/**Phone OTP-first login; Telegram Mini App remains an additional compatible path.*/

import { AlertCircle, LogIn, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { panelForRole } from "@/app/guards/panel";
import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { getTelegramContext } from "@/services/telegram";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { normalizeUzPhone } from "@/utils/phone";

const RESEND_SECONDS = 60;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const status = useAuthStore((s) => s.status);
  const setUser = useAuthStore((s) => s.setUser);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const login = useAuthStore((s) => s.login);
  const context = getTelegramContext();
  const role = useAuthStore((s) => s.user?.role);
  const explicit = (location.state as { from?: string } | null)?.from;
  const target =
    explicit && explicit !== "/" ? explicit : role ? `/${panelForRole(role)}/dashboard` : "/";

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [rawPhone, setRawPhone] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const inflight = useRef(false);

  useEffect(() => {
    if (status === "authenticated") navigate(target, { replace: true });
  }, [status, navigate, target]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const redirect = (nextRole: string) => {
    navigate(`/${panelForRole(nextRole as "OWNER" | "MANAGER" | "EMPLOYEE")}/dashboard`, {
      replace: true,
    });
  };

  const requestCode = async () => {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setLocalError(null);
    try {
      const normalized = normalizeUzPhone(rawPhone);
      await authApi.phoneRequestOtp(normalized);
      setPhone(normalized);
      setStep("otp");
      setResendIn(RESEND_SECONDS);
      toast.success("Agar raqam tizimda bo‘lsa, kod yuborildi.");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Kod yuborilmadi.");
    } finally {
      setBusy(false);
      inflight.current = false;
    }
  };

  const verify = async () => {
    if (inflight.current || !/^\d{6}$/.test(code)) {
      setLocalError("6 xonali kodni kiriting.");
      return;
    }
    inflight.current = true;
    setBusy(true);
    setLocalError(null);
    try {
      const result = await authApi.phoneVerifyOtp(phone, code);
      setTokens(result.access, result.refresh);
      setUser(result.user, result.branch_ids);
      useAuthStore.setState({ status: "authenticated", error: null });
      toast.success("Muvaffaqiyatli kirish.");
      redirect(result.user.role);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Kod tasdiqlanmadi.");
    } finally {
      setBusy(false);
      inflight.current = false;
    }
  };

  const telegramLogin = async () => {
    clearError();
    if (inflight.current) return;
    inflight.current = true;
    if (await login()) redirect(useAuthStore.getState().user?.role ?? "EMPLOYEE");
    inflight.current = false;
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <span className="wordmark">MARIO PIZZA</span>
        <h1 className="mt-4 text-[26px] font-bold leading-tight text-ink md:text-title">
          WorkTime ga kirish
        </h1>
        <p className="mt-2 text-base text-ink-600">
          Telefon raqamingiz va tasdiqlash kodi orqali tizimga kiring.
        </p>

        {step === "phone" ? (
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
                onChange={(event) => setRawPhone(event.target.value)}
                placeholder="90 123 45 67"
                className="flex-1"
              />
            </div>
            <Button className="w-full" onClick={() => void requestCode()} disabled={busy}>
              {busy ? "Yuborilmoqda…" : "Davom etish"}
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <Label htmlFor="otp">Tasdiqlash kodi</Label>
            <Input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              placeholder="000000"
            />
            <p className="text-caption text-ink-600">{phone} raqamiga yuborildi.</p>
            <Button className="w-full" onClick={() => void verify()} disabled={busy}>
              {busy ? "Tasdiqlanmoqda…" : "Kirish"}
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              disabled={resendIn > 0 || busy}
              onClick={() => void requestCode()}
            >
              {resendIn > 0 ? `Qayta yuborish (${resendIn}s)` : "Kodni qayta yuborish"}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setStep("phone");
                setCode("");
                setLocalError(null);
              }}
            >
              Raqamni o‘zgartirish
            </Button>
          </div>
        )}

        {context.isTelegram && (
          <div className="mt-5 space-y-3 border-t border-fog pt-4">
            <div className="flex items-center gap-2 text-label text-ink-600">
              <ShieldCheck size={18} className="text-ok" /> Telegram Mini App muhiti aniqlangan
            </div>
            <Button variant="secondary" className="w-full" onClick={() => void telegramLogin()}>
              <LogIn size={18} /> Telegram orqali kirish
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
