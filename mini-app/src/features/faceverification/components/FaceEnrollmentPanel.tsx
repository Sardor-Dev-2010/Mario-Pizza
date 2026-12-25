import { statusLabel } from "@/utils/labels";
import {
  CheckCircle2,
  Clock3,
  FileImage,
  Info,
  MinusCircle,
  ScanFace,
  ShieldCheck,
  UserRoundCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { LegalText } from "@/components/ui/legal-text";
import { errorMessage } from "@/services/api/client";
import { faceApi, type BiometricConsent } from "@/services/api/faceverification";
import { FaceScanner } from "./FaceScanner";

function faceStatusTone(status: string | null): {
  tone: "present" | "late" | "absent" | "off";
  icon: ReactNode;
} {
  switch (status) {
    case "VERIFIED":
    case "ACTIVE":
      return { tone: "present", icon: <CheckCircle2 size={14} aria-hidden="true" /> };
    case "PENDING":
      return { tone: "late", icon: <Clock3 size={14} aria-hidden="true" /> };
    case "REJECTED":
    case "UNAVAILABLE":
      return { tone: "absent", icon: <XCircle size={14} aria-hidden="true" /> };
    default:
      return { tone: "off", icon: <MinusCircle size={14} aria-hidden="true" /> };
  }
}

/**Downscaled JPEG frame: large phone photos would exceed the API body limit.*/
import { fileToBase64Frame as toBase64 } from "@/utils/image";

/**Collapsed policy text: the summary stays a 44px target, content keeps its line breaks.*/
function PolicyDisclosure({
  icon,
  summary,
  text,
}: {
  icon: ReactNode;
  summary: string;
  text: string;
}) {
  return (
    <details className="rounded-input border border-fog bg-white px-3">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-label text-brand-600">
        {icon}
        {summary}
      </summary>
      <p className="whitespace-pre-wrap pb-3 text-label text-ink-600">{text}</p>
    </details>
  );
}

export function FaceEnrollmentPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [message, setMessage] = useState("Yuz namunasi holati yuklanmoqda…");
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

  // Show the stored enrollment state instead of assuming NOT_RUN on every mount.
  useEffect(() => {
    let active = true;
    void Promise.resolve(faceApi.getEnrollment())
      .then((next) => {
        if (!active) return;
        setStatus(next.status);
        if (next.has_template || next.status === "VERIFIED") {
          setMessage("Yuz namunasi avval yuklangan.");
        } else {
          setMessage("Yuz namunasi hali yuklanmadi.");
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("UNAVAILABLE");
        setMessage("Yuz namunasi holati yuklanmadi.");
      });
    return () => {
      active = false;
    };
  }, []);

  const consentGranted = consent?.consent_status === "GRANTED" && consent.consent_active;
  const faceStatus = status ? statusLabel(status) : "Yuklanmoqda…";
  const faceTone = faceStatusTone(status);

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

  /**One enrollment path for a camera frame and a picked file.*/
  async function enrollFrame(frame: string) {
    if (!consentGranted) {
      setMessage("Yuz namunasini yuklash uchun alohida biometrik rozilik kerak.");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const result = await faceApi.enroll(frame);
      setStatus(result.status);
      setMessage("Yuz namunasi qabul qilindi. Kadr saqlanmadi.");
      const nextConsent = await faceApi.getConsent().catch(() => null);
      if (nextConsent) setConsent(nextConsent);
    } catch (error) {
      setMessage(errorMessage(error));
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
    try {
      await enrollFrame(await toBase64(file));
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Card>
      <CardHeader className="items-start">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ScanFace size={20} strokeWidth={1.75} aria-hidden="true" /> Yuz namunasi
          </CardTitle>
          <p className="mt-1 text-caption text-ink-600">
            Biometrik rozilik asosida; kadr saqlanmaydi.
          </p>
        </div>
        <StatusBadge tone={faceTone.tone} icon={faceTone.icon}>
          {faceStatus}
        </StatusBadge>
      </CardHeader>

      <CardContent className="space-y-6">
        <section className="space-y-3" aria-labelledby="biometric-consent-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="biometric-consent-title" className="text-sub text-ink">
              Biometrik rozilik
            </h3>
            <StatusBadge
              tone={consentGranted ? "present" : "off"}
              icon={
                consentGranted ? (
                  <CheckCircle2 size={14} aria-hidden="true" />
                ) : (
                  <MinusCircle size={14} aria-hidden="true" />
                )
              }
            >
              {consentGranted ? "Rozilik faol" : "Rozilik berilmagan"}
            </StatusBadge>
          </div>
          <p className="text-label text-ink-600">
            Hujjat holati: loyiha — huquqiy tekshiruv va tasdiqlash talab qilinadi.
          </p>

          <section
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
          </section>

          <div className="space-y-3 rounded-input border border-fog bg-ice p-4">
            <h4 className="flex items-center gap-2 text-label font-semibold text-ink">
              <ShieldCheck size={16} className="text-ink-600" aria-hidden="true" />
              Saqlash, o‘chirish va muqobil tartib
            </h4>
            <p className="text-label text-ink-600">
              {consent?.deletion_explanation ??
                "Biometrik qayta ishlash uchun alohida rozilik talab qilinadi."}
            </p>
            {consent?.retention_text && (
              <PolicyDisclosure
                icon={<Clock3 size={14} aria-hidden="true" />}
                summary="To‘liq saqlash siyosati"
                text={consent.retention_text}
              />
            )}
            <p className="flex items-start gap-2 text-label text-ink-600">
              <UserRoundCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{consent?.manual_fallback}</span>
            </p>
          </div>

          <label
            className="flex cursor-pointer items-start gap-3 rounded-input border border-fog bg-white p-3 text-label text-ink"
            htmlFor="biometric-consent"
          >
            <Checkbox
              id="biometric-consent"
              checked={consentChecked}
              onChange={(event) => setConsentChecked(event.target.checked)}
              disabled={busy || !consent?.consent_text}
              className="mt-0.5"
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
            <PolicyDisclosure
              icon={<XCircle size={14} aria-hidden="true" />}
              summary="Rozilikni qaytarib olish tartibi"
              text={consent.refusal_text}
            />
          )}
        </section>

        <div className="border-t border-fog" />

        <section className="space-y-3" aria-labelledby="face-enrollment-title">
          <h3 id="face-enrollment-title" className="text-sub text-ink">
            Namuna fayli
          </h3>
          <p className="text-label text-ink-600">
            Kadr faqat siz tasdiqlagandan keyin yuboriladi va saqlanmaydi. Kameradan oling yoki rasm
            faylini tanlang.
          </p>
          {consentGranted && <FaceScanner label="Kameradan kadr olish" onFrame={enrollFrame} />}
          <p className="text-label text-ink-600">Yoki fayldan tanlang:</p>
          <div className="rounded-input border border-dashed border-ink-300 bg-ice p-3">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              aria-label="Yuz kadri"
              className="block w-full cursor-pointer rounded-input border border-fog bg-white p-2 text-label file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-btn file:border-0 file:bg-mist file:px-4 file:text-label file:font-semibold file:text-ink hover:file:bg-powder disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!consentGranted || busy}
            />
            <p className="mt-2 flex items-center gap-1.5 text-caption text-ink-600">
              <FileImage size={14} aria-hidden="true" />
              Faqat rasm fayllari. Yuklangandan keyin kadr serverda saqlanmaydi.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void submit()}
            disabled={!consentGranted}
            loading={busy}
          >
            Namunani yuklash
          </Button>
          {!consentGranted && (
            <p className="text-label text-ink-600" role="status">
              Namuna yuklash uchun avval yuqorida biometrik rozilik bering.
            </p>
          )}
        </section>

        <div className="space-y-2 rounded-input border border-fog bg-ice p-3">
          <p role="status" className="flex items-start gap-2 text-label text-ink-600">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </p>
          <p className="text-caption text-ink-600">Holat: {faceStatus}</p>
        </div>
      </CardContent>
    </Card>
  );
}
