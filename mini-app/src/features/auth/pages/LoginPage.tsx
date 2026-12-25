/**Closed workforce login: phone + password, with mandatory first-login password setup.*/

import { AlertCircle, Clock3, Eye, EyeOff, Info, LogIn, Users, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { authApi } from "@/services/api/auth";
import { setTokens } from "@/services/api/session";
import { getTelegramContext } from "@/services/telegram";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { normalizeUzPhone } from "@/utils/phone";

const AUTH_FEATURES = [
  { icon: Clock3, title: "Davomat", text: "GPS bilan kelish-ketish va tasdiqlash." },
  { icon: Users, title: "Jamoa", text: "Smenalar, vazifalar va filiallar." },
  { icon: Wallet, title: "Oylik", text: "Kunlik hisob, jarima, bonus va avans." },
];

/**Rings echo the donut charts of the product; they are the one loud element. */
const RINGS = [560, 430, 300, 170];

/**One stage for every auth state: brand story on desktop, form first on phones. */
function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-brand-700 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(169,163,245,0.35),transparent_55%)]"
        />
        {RINGS.map((size, index) => (
          <div
            key={size}
            aria-hidden="true"
            className="pointer-events-none absolute rounded-full border border-white/10"
            style={{
              width: size,
              height: size,
              right: -size * 0.42,
              bottom: -size * 0.42,
              opacity: 1 - index * 0.16,
            }}
          />
        ))}

        <div className="relative flex items-baseline justify-between gap-3">
          <span className="text-[14px] font-bold uppercase tracking-[0.32em] text-white">
            MARIO PIZZA
          </span>
          <span className="text-caption font-semibold uppercase tracking-[0.32em] text-ice/60">
            WorkTime
          </span>
        </div>

        <div className="relative max-w-xl">
          <p className="text-caption font-semibold uppercase tracking-[0.24em] text-ice/60">
            Ishchi kuchini boshqarish
          </p>
          <h1 className="mt-4 text-balance text-[40px] font-extrabold leading-[1.04] tracking-[-0.035em] text-white xl:text-[52px]">
            Davomat, oylik va jamoa — bitta joyda.
          </h1>
          <ul className="mt-10 space-y-5">
            {AUTH_FEATURES.map((feature) => (
              <li key={feature.title} className="flex items-start gap-4">
                <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-input bg-white/10 text-ice">
                  <feature.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">{feature.title}</p>
                  <p className="mt-0.5 text-base text-ice/70">{feature.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-caption text-ice/50">Mario Pizza · Ichki tizim</p>
      </aside>

      <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10 lg:min-h-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(207,202,250,0.45),transparent_60%)]"
        />
        <div className="relative w-full max-w-md">
          <div className="mb-6 flex items-baseline justify-between gap-3 px-1 lg:hidden">
            <span className="wordmark">MARIO PIZZA</span>
            <span className="text-caption font-semibold uppercase tracking-[0.18em] text-ink-500">
              WorkTime
            </span>
          </div>
          <Card className="animate-fade-rise border-fog p-6 shadow-2 md:p-8">{children}</Card>
          <p className="mt-6 text-center text-caption text-ink-500">
            @MarioPizzaWorktimeBot · Telegram Mini App
          </p>
        </div>
      </div>
    </main>
  );
}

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
    let phone: string;
    try {
      phone = normalizeUzPhone(rawPhone);
    } catch {
      setLocalError("Telefon raqami noto‘g‘ri. 9 xonali raqam kiriting.");
      document.getElementById("phone")?.focus();
      return;
    }
    if (!password) {
      setLocalError("Parolni kiriting.");
      document.getElementById("password")?.focus();
      return;
    }
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true);
    setLocalError(null);
    clearError();
    try {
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
    if (newPassword.length < 10) {
      setLocalError("Yangi parol kamida 10 belgidan iborat bo‘lishi kerak.");
      document.getElementById("new-password")?.focus();
      return;
    }
    if (newPassword !== confirm) {
      setLocalError("Parollar mos kelmadi.");
      document.getElementById("confirm-password")?.focus();
      return;
    }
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
      <AuthShell>
        <h1 className="text-title-sm tracking-[-0.03em] text-ink">WorkTime ga kirish</h1>
        <p className="mt-2 text-base text-ink-600">
          Xodimlar davomati va ish vaqtini Telegram orqali boshqaring.
        </p>
        <div
          className="mt-6 rounded-input border border-brand-100 bg-brand-50 p-4 text-base text-ink-600"
          role="note"
        >
          <p className="flex items-start gap-2">
            <Info size={18} className="mt-0.5 shrink-0 text-indigo" aria-hidden="true" />
            <span>
              Bu sahifa faqat Telegram Mini App ichida ishlaydi. Ilovani Mario Pizza WorkTime boti
              orqali oching.
            </span>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="text-title-sm tracking-[-0.03em] text-ink">
        {setup ? "Yangi parol yarating" : "WorkTime ga kirish"}
      </h1>
      <p className="mt-2 text-base text-ink-600">
        {setup
          ? "Vaqtinchalik parolni doimiy parol bilan almashtiring."
          : "Telefon raqami va parolingiz bilan tizimga kiring."}
      </p>

      <form
        noValidate
        className="mt-5 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void (setup ? submitSetup() : submitLogin());
        }}
      >
        {setup ? (
          <>
            <Label htmlFor="new-password">Yangi parol</Label>
            <Input
              id="new-password"
              aria-invalid={Boolean(localError || error)}
              aria-describedby={localError || error ? "login-error" : undefined}
              name="new-password"
              type={visible ? "text" : "password"}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
            />
            <Label htmlFor="confirm-password">Parolni tasdiqlang</Label>
            <Input
              id="confirm-password"
              aria-invalid={Boolean(localError || error)}
              aria-describedby={localError || error ? "login-error" : undefined}
              name="confirm-password"
              type={visible ? "text" : "password"}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              aria-label={visible ? "Parolni yashirish" : "Parolni ko‘rsatish"}
              aria-pressed={visible}
              className="grid min-h-11 min-w-11 place-items-center text-caption text-indigo"
              onClick={() => setVisible((value) => !value)}
            >
              {visible ? (
                <EyeOff size={16} aria-hidden="true" />
              ) : (
                <Eye size={16} aria-hidden="true" />
              )}{" "}
              {visible ? "Parolni yashirish" : "Parolni ko‘rsatish"}
            </button>
            <p className="text-caption text-ink-600">
              Kamida 10 belgi, katta-kichik harf, raqam va maxsus belgi. Oddiy parollar qabul
              qilinmaydi.
            </p>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Saqlanmoqda…" : "Saqlash"}
            </Button>
          </>
        ) : (
          <>
            <Label htmlFor="phone">Telefon raqami</Label>
            <div className="flex items-center gap-2">
              <span className="flex min-h-11 items-center rounded-input border border-input bg-mist px-3 text-base text-ink">
                +998
              </span>
              <Input
                id="phone"
                aria-invalid={Boolean(localError || error)}
                aria-describedby={localError || error ? "login-error" : undefined}
                name="phone"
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
                aria-invalid={Boolean(localError || error)}
                aria-describedby={localError || error ? "login-error" : undefined}
                name="password"
                type={visible ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                className="pr-12"
              />
              <button
                type="button"
                aria-label={visible ? "Parolni yashirish" : "Parolni ko‘rsatish"}
                aria-pressed={visible}
                className="absolute right-1 top-1 grid min-h-11 min-w-11 place-items-center text-ink-600"
                onClick={() => setVisible((value) => !value)}
              >
                {visible ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={busy || rawPhone.replace(/[^0-9]/g, "").length < 9}
            >
              <LogIn size={18} aria-hidden="true" /> {busy ? "Kirish…" : "Kirish"}
            </Button>
          </>
        )}

        {(localError || error) && (
          <p
            id="login-error"
            tabIndex={-1}
            className="mt-4 flex items-start gap-2 text-label text-brand-600"
            role="alert"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{" "}
            {localError ?? error}
          </p>
        )}
      </form>
    </AuthShell>
  );
}
