import { ScanFace } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LegalText } from "@/components/ui/legal-text";
import { faceApi, type BiometricConsent } from "@/services/api/faceverification";

const FACE_STATUS_LABELS: Record<string, string> = {
  NOT_RUN: "Tekshirilmagan",
  DISABLED: "O‘chirilgan",
  PENDING: "Kutilmoqda",
  VERIFIED: "Tasdiqlangan",
  REJECTED: "Rad etilgan",
  ACTIVE: "Faol",
};

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Kadr o‘qilmadi."));
    reader.readAsDataURL(file);
  });
}

export function FaceEnrollmentPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("NOT_RUN");
  const [message, setMessage] = useState("Yuz namunasi hali yuklanmadi.");
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState<BiometricConsent | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentLoading, setConsentLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.resolve(faceApi.getConsent())
      .then((next) => {
        if (active) setConsent(next ?? null);
      })
      .catch(() => {
        if (active) setMessage("Rozilik matni yuklanmadi. Biometrik tekshiruv to‘xtatildi.");
      })
      .finally(() => {
        if (active) setConsentLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const consentGranted = consent?.consent_status === "GRANTED" && consent.consent_active;

  async function grantConsent() {
    if (!consentChecked || busy) return;
    setBusy(true);
    try {
      const next = await faceApi.grantConsent();
      setConsent(next);
      setConsentChecked(false);
      setMessage("Biometrik rozilik versiyasi va vaqti saqlandi. Kadr hali olinmadi.");
    } catch {
      setMessage("Rozilikni saqlab bo‘lmadi. Biometrik tekshiruv to‘xtatildi.");
    } finally {
      setBusy(false);
    }
  }

  async function refuseOrWithdraw() {
    if (busy) return;
    setBusy(true);
    try {
      const next = await faceApi.refuseOrWithdrawConsent();
      setConsent(next);
      setConsentChecked(false);
      setStatus("DISABLED");
      setMessage(
        "Biometrik rozilik berilmadi yoki qaytarib olindi. Biometrik tekshiruv to‘xtatildi; qo‘lda tekshiruv tartibini so‘rash mumkin.",
      );
    } catch {
      setMessage("Rozilik holati saqlanmadi. Biometrik tekshiruv to‘xtatildi.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setMessage("Avval kadr tanlang.");
      return;
    }
    if (!consentGranted) {
      setMessage("Yuz namunasini yuklash uchun alohida biometrik rozilik kerak.");
      return;
    }
    setBusy(true);
    try {
      const frame = await toBase64(file);
      const result = await faceApi.enroll(frame);
      setStatus(result.status);
      setMessage("Yuz namunasi qabul qilindi. Kadr saqlanmadi.");
      const nextConsent = await faceApi.getConsent().catch(() => null);
      if (nextConsent) setConsent(nextConsent);
    } catch {
      setMessage("Yuz namunasi qabul qilinmadi. Rozilik matni va kadrni tekshiring.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScanFace size={20} strokeWidth={1.75} aria-hidden="true" /> Yuz namunasi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-3" aria-labelledby="biometric-consent-title">
          <h3 id="biometric-consent-title" className="text-sub text-ink">
            Biometrik rozilik
          </h3>
          <p className="text-label text-ink-600">
            Hujjat holati: loyiha — huquqiy tekshiruv va tasdiqlash talab qilinadi.
          </p>
          <div
            className="max-h-72 overflow-y-auto rounded-input border border-fog bg-mist p-4"
            aria-label="Biometrik rozilik matni"
          >
            {consentLoading ? (
              "Rozilik matni yuklanmoqda…"
            ) : consent?.consent_text ? (
              <LegalText text={consent.consent_text} />
            ) : (
              "Rozilik matni mavjud emas."
            )}
          </div>

          <div className="space-y-2 rounded-input border border-fog p-3">
            <h4 className="text-label font-semibold text-ink">
              Saqlash, o‘chirish va muqobil tartib
            </h4>
            <p className="text-label text-ink-600">
              {consent?.deletion_explanation ??
                "Biometrik qayta ishlash uchun alohida rozilik talab qilinadi."}
            </p>
            {consent?.retention_text && (
              <details>
                <summary className="cursor-pointer text-label text-indigo">
                  To‘liq saqlash siyosati
                </summary>
                <p className="mt-2 whitespace-pre-wrap text-label text-ink-600">
                  {consent.retention_text}
                </p>
              </details>
            )}
            <p className="text-label text-ink-600">{consent?.manual_fallback}</p>
          </div>

          <label className="flex items-start gap-3 text-label text-ink" htmlFor="biometric-consent">
            <input
              id="biometric-consent"
              type="checkbox"
              checked={consentChecked}
              onChange={(event) => setConsentChecked(event.target.checked)}
              disabled={busy || !consent?.consent_text}
              className="mt-0.5 h-6 w-6 shrink-0 accent-indigo"
            />
            <span>
              Men yuqoridagi biometrik ma’lumotlarni qayta ishlash, saqlash cheklovlari va o‘chirish
              shartlari bilan tanishdim; alohida rozilik beraman.
            </span>
          </label>
          {consent?.consent_status === "GRANTED" && (
            <p className="text-caption text-ink-600">
              Amaldagi rozilik versiyasi: {consent.consent_version || "tasdiqlanmagan"}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void grantConsent()}
              disabled={busy || !consentChecked}
            >
              Rozilik beraman
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void refuseOrWithdraw()}
              disabled={busy}
            >
              Rozilik bermayman / qaytarib olaman
            </Button>
          </div>
          {consent?.refusal_text && (
            <details>
              <summary className="cursor-pointer text-label text-indigo">
                Rozilikni qaytarib olish tartibi
              </summary>
              <p className="mt-2 whitespace-pre-wrap text-label text-ink-600">
                {consent.refusal_text}
              </p>
            </details>
          )}
        </section>

        <section className="space-y-3" aria-labelledby="face-enrollment-title">
          <h3 id="face-enrollment-title" className="text-sub text-ink">
            Namuna fayli
          </h3>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            aria-label="Yuz kadri"
            className="block w-full cursor-pointer rounded-input border border-fog bg-white p-2 text-label file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-btn file:border-0 file:bg-mist file:px-4 file:text-label file:font-semibold file:text-ink hover:file:bg-powder disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!consentGranted || busy}
          />
          <Button type="button" onClick={() => void submit()} disabled={busy || !consentGranted}>
            {busy ? "Yuklanmoqda…" : "Namunani yuklash"}
          </Button>
        </section>

        <p role="status" className="text-label text-ink-600">
          {message}
        </p>
        <p className="text-caption text-ink-600">Holat: {FACE_STATUS_LABELS[status] ?? status}</p>
      </CardContent>
    </Card>
  );
}
