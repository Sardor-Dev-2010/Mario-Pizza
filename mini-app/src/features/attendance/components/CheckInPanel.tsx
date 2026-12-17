/**Signature check-in/out panel: employee face check-in, GPS, confirmation, pending state.*/

import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LocateFixed,
  MapPin,
  ScanFace,
  ShieldAlert,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/feedback";
import { FaceScanner } from "@/features/faceverification/components/FaceScanner";
import { faceApi } from "@/services/api/faceverification";
import { useGeolocation, type Coordinates } from "@/hooks";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useCheckIn, useCheckOut } from "../hooks/useAttendance";
import { formatDistance, formatTime, formatMinutes } from "@/utils/format";
import type { AttendanceSummary } from "@/types/api";
import { toBackendCoordinate } from "@/utils/geo";
import type { AttendanceGPSStatus } from "@/services/api/attendance";

const REAL_LIVENESS_ENABLED = import.meta.env.VITE_FACE_LIVENESS_ENABLED === "true";

const LivenessFaceScanner = REAL_LIVENESS_ENABLED
  ? lazy(() =>
      import("@/features/faceverification/components/LivenessFaceScanner").then((module) => ({
        default: module.LivenessFaceScanner,
      })),
    )
  : null;

interface Props {
  summary?: AttendanceSummary;
  mode: "in" | "out";
  branchId: string | null;
  attendanceId: string | null;
  shiftId?: string | null;
  pending?: boolean;
  branchName?: string | null;
}

function noLocationStatus(error: string | null): AttendanceGPSStatus {
  return error?.toLowerCase().includes("ruxsati")
    ? "LOCATION_PERMISSION_DENIED"
    : "LOCATION_UNAVAILABLE";
}

function locationPayload(coordinates: Coordinates | null) {
  if (!coordinates) return {};
  return {
    latitude: toBackendCoordinate(coordinates.latitude),
    longitude: toBackendCoordinate(coordinates.longitude),
    gps_accuracy_meters: Math.max(1, Math.round(coordinates.accuracy)),
  };
}

export function CheckInPanel({
  summary,
  mode,
  branchId,
  attendanceId,
  shiftId,
  pending,
  branchName,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [faceConsentActive, setFaceConsentActive] = useState<boolean | null>(null);
  const [faceMessage, setFaceMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const idempotency = useIdempotencyKey();
  const geo = useGeolocation();
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();
  const mutation = mode === "in" ? checkIn : checkOut;

  const isIn = mode === "in";
  const label = isIn ? "Keldim" : "Ketdim";

  useEffect(() => {
    if (!isIn) return;
    let active = true;
    void Promise.resolve(faceApi.getConsent())
      .then((consent) => {
        if (active) {
          setFaceConsentActive(
            Boolean(consent?.consent_status === "GRANTED" && consent.consent_active),
          );
        }
      })
      .catch(() => {
        if (active) setFaceConsentActive(false);
      });
    return () => {
      active = false;
    };
  }, [isIn]);

  if (!branchId || (!isIn && !attendanceId)) {
    return (
      <section className="rounded-card border border-fog bg-card p-5 shadow-1 md:p-[22px]">
        <p className="text-base text-ink-600">Davomat uchun filial biriktirilgan bo‘lishi kerak.</p>
      </section>
    );
  }

  const checkInLocation = (coordinates: Coordinates | null, gpsStatus?: AttendanceGPSStatus) => ({
    ...(coordinates
      ? locationPayload(coordinates)
      : { gps_status: gpsStatus ?? noLocationStatus(geo.error) }),
  });

  const submitCheckInWithLiveness = async (sessionId: string) => {
    if (!branchId) return;
    const idempotencyKey = idempotency.get();
    setFaceMessage(null);
    const coordinates = await geo.locate();
    const result = await checkIn.mutateAsync({
      branch_id: branchId,
      idempotency_key: idempotencyKey,
      ...checkInLocation(coordinates),
      ...(shiftId ? { shift_id: shiftId } : {}),
    });
    const eventId = result?.event?.id;
    if (eventId) {
      try {
        const verification = await faceApi.verifyWithSession(eventId, sessionId);
        setFaceMessage(
          verification.status === "VERIFIED"
            ? "Jonli yuz tekshiruvi muvaffaqiyatli. Davomat tasdiqlashni kutmoqda."
            : verification.reason || "Jonli yuz tekshiruvi aniqlanmadi.",
        );
      } catch {
        setFaceMessage("Jonli yuz tekshiruvi natijasi olinmadi.");
      }
    }
  };

  const beginCheckIn = async () => {
    if (faceConsentActive === false) return;
    await geo.locate();
    setConfirming(true);
  };

  const submitCheckInWithFace = async (frame: string) => {
    if (!branchId) return;
    const idempotencyKey = idempotency.get();
    setFaceMessage(null);
    const coordinates = await geo.locate();
    const result = await checkIn.mutateAsync({
      branch_id: branchId,
      idempotency_key: idempotencyKey,
      ...checkInLocation(coordinates),
      ...(shiftId ? { shift_id: shiftId } : {}),
    });

    const eventId = result?.event?.id;
    if (eventId) {
      try {
        const verification = await faceApi.verify(eventId, frame);
        if (verification.status === "VERIFIED") {
          setFaceMessage("Yuz tekshiruvi muvaffaqiyatli. Davomat menejer tasdig‘ini kutmoqda.");
        } else {
          setFaceMessage(
            verification.reason ||
              "Yuz tekshiruvi aniqlanmadi. Qo‘lda tekshiruv uchun menejerga yuborildi.",
          );
        }
      } catch {
        setFaceMessage(
          "Yuz tekshiruvi natijasi olinmadi. Davomat yozuvi qo‘lda tekshiruv kutmoqda.",
        );
      }
    }
    idempotency.release();
    setConfirming(false);
  };

  const submitCheckInWithoutFace = async () => {
    if (!branchId) return;
    const idempotencyKey = idempotency.get();
    try {
      const coordinates = await geo.locate();
      await checkIn.mutateAsync({
        branch_id: branchId,
        idempotency_key: idempotencyKey,
        ...checkInLocation(coordinates),
        ...(shiftId ? { shift_id: shiftId } : {}),
      });
      setFaceMessage("Qo‘lda tekshiruv so‘raldi. Vakolatli menejer tekshiruvi kutilmoqda.");
      idempotency.release();
      setConfirming(false);
    } catch {
      setFaceMessage("Kelish yozuvi yuborilmadi. Qaytadan urinib ko‘ring.");
    }
  };

  const submitWithoutLocation = async (
    gpsStatus: "LOCATION_PERMISSION_DENIED" | "LOCATION_UNAVAILABLE",
  ) => {
    const idempotencyKey = idempotency.get();
    if (isIn) return;
    await checkOut.mutateAsync({
      attendance_id: attendanceId!,
      gps_status: gpsStatus,
      idempotency_key: idempotencyKey,
    });
    idempotency.release();
    setConfirming(false);
  };

  const submit = async () => {
    if (isIn) return;
    if (!geo.coordinates) return;
    const idempotencyKey = idempotency.get();
    await checkOut.mutateAsync({
      attendance_id: attendanceId!,
      latitude: toBackendCoordinate(geo.coordinates.latitude),
      longitude: toBackendCoordinate(geo.coordinates.longitude),
      gps_accuracy_meters: Math.max(1, Math.round(geo.coordinates.accuracy)),
      idempotency_key: idempotencyKey,
    });
    idempotency.release();
    setConfirming(false);
  };

  return (
    <section
      className="rounded-card border border-fog bg-card p-5 shadow-1 md:p-[22px]"
      aria-labelledby="checkin-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sub text-ink" id="checkin-title">
            {isIn ? "Ish boshlanishi" : "Ish tugashi"}
          </h2>
          <p className="mt-1 font-mono text-[28px] font-medium tabular-nums text-ink md:text-stat">
            {formatTime(now.toISOString())}:{String(now.getSeconds()).padStart(2, "0")}
          </p>
          <p className="mt-1 text-caption text-ink-600">{branchName ?? "Faol filial"}</p>
        </div>
        {pending ? (
          <StatusBadge tone="late" icon={<Clock3 size={14} />}>
            Tasdiqlash kutilmoqda
          </StatusBadge>
        ) : geo.status === "ready" ? (
          <StatusBadge tone="present" icon={<CheckCircle2 size={14} />}>
            Joylashuv olindi
          </StatusBadge>
        ) : (
          <StatusBadge tone="off" icon={<MapPin size={14} />}>
            Joylashuv talab qilinadi
          </StatusBadge>
        )}
      </div>

      {summary && (
        <div className="mt-4 grid grid-cols-2 gap-4 rounded-input bg-brand-600 p-4 text-white sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <p className="text-caption">Bugungi smena</p>
            <p className="text-sub tabular-nums">
              {summary.shift_start
                ? `${formatTime(summary.shift_start)} – ${summary.shift_end ? formatTime(summary.shift_end) : "—"}`
                : "Rejalashtirilmagan"}
            </p>
          </div>
          <div>
            <p className="text-caption">Ishlangan</p>
            <p className="text-sub tabular-nums">{formatMinutes(summary.worked_minutes)}</p>
          </div>
          <div>
            <p className="text-caption">Kechikish</p>
            <p className="text-sub tabular-nums">{formatMinutes(summary.late_minutes)}</p>
          </div>
        </div>
      )}
      <p className="mt-4 max-w-[70ch] text-label text-ink-600">
        Davomat uchun GPS kerak. Jonli kuzatuv smenada faqat roziligingiz bilan ishlaydi.
      </p>
      {isIn && (
        <p className="mt-2 max-w-[70ch] text-label text-ink-600">
          Yuzni tekshirish uchun yuborilgan kadr saqlanmaydi. Qo‘lda tekshiruvni ham tanlashingiz
          mumkin.
        </p>
      )}

      {geo.error && (
        <div
          className="mt-4 flex items-start gap-2 rounded-input border border-late bg-late-bg p-3 text-label text-late"
          role="alert"
        >
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <span>{geo.error}</span>
        </div>
      )}
      {geo.error && !isIn && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={mutation.isPending || pending}
            onClick={() => void geo.locate()}
          >
            Qayta urinish
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={mutation.isPending || pending}
            onClick={() =>
              void submitWithoutLocation(
                geo.error?.toLowerCase().includes("ruxsati")
                  ? "LOCATION_PERMISSION_DENIED"
                  : "LOCATION_UNAVAILABLE",
              )
            }
          >
            Joylashuvsiz tekshiruvga yuborish
          </Button>
        </div>
      )}
      {geo.error && isIn && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void geo.locate()}>
            Joylashuvni qayta olish
          </Button>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {pending ? (
          <Button variant="secondary" className="w-full" disabled>
            <Clock3 size={18} /> Tasdiqlash kutilmoqda
          </Button>
        ) : isIn ? (
          <>
            {faceConsentActive === false && (
              <p className="rounded-input border border-fog bg-mist p-3 text-label text-ink-600">
                Biometrik rozilik yo‘q. Yuzni skanerlash o‘rniga qo‘lda tekshiruvni so‘rash mumkin.
              </p>
            )}
            <Button
              className="w-full"
              disabled={checkIn.isPending || faceConsentActive === false}
              onClick={() => void beginCheckIn()}
            >
              <ScanFace size={18} aria-hidden="true" /> {label}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={checkIn.isPending}
              onClick={() => void submitCheckInWithoutFace()}
            >
              Qo‘lda tekshiruvni so‘rash
            </Button>
          </>
        ) : (
          <Button
            className="w-full"
            disabled={geo.status === "locating" || mutation.isPending}
            onClick={() => void geo.locate().then((coords) => coords && setConfirming(true))}
          >
            {geo.status === "locating" ? (
              <>
                <LocateFixed size={18} className="animate-spin" /> Joylashuv aniqlanmoqda…
              </>
            ) : (
              <>
                <MapPin size={18} /> {label}
              </>
            )}
          </Button>
        )}
      </div>

      {mutation.isSuccess && (
        <div
          className="mt-4 flex items-center gap-2 rounded-input bg-powder p-3 text-label text-ink"
          role="status"
        >
          <CheckCircle2 size={16} /> Yozuv yuborildi. Menejer tasdiqlagach holat yangilanadi.
        </div>
      )}
      {faceMessage && (
        <p className="mt-3 text-label text-ink-600" role="status">
          {faceMessage}
        </p>
      )}
      {checkIn.isError && isIn && (
        <p className="mt-3 flex items-center gap-2 text-label text-brand-600" role="alert">
          <AlertCircle size={16} /> Kelish yozuvi yuborilmadi. Qaytadan urinib ko‘ring yoki qo‘lda
          tekshiruvni so‘rang.
        </p>
      )}

      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Joylashuvni tasdiqlang">
        <div className="space-y-3">
          {geo.coordinates && (
            <dl className="grid grid-cols-2 gap-2 rounded-input bg-mist p-3 text-label">
              <dt className="text-ink-600">Kenglik</dt>
              <dd className="text-right font-mono">{geo.coordinates.latitude.toFixed(6)}</dd>
              <dt className="text-ink-600">Uzunlik</dt>
              <dd className="text-right font-mono">{geo.coordinates.longitude.toFixed(6)}</dd>
              <dt className="text-ink-600">Aniqlik</dt>
              <dd className="text-right font-mono">
                {formatDistance(String(geo.coordinates.accuracy))}
              </dd>
            </dl>
          )}
          {isIn ? (
            <>
              <p className="text-base text-ink-600">
                Koordinatalar filial chegarasi bilan serverda tekshiriladi. Kelish uchun faqat
                sizning yuzingizni skanerlab, kadr yuboring. Kadr saqlanmaydi.
              </p>
              {faceConsentActive === false ? (
                <p className="rounded-input border border-fog bg-mist p-3 text-label text-ink-600">
                  Biometrik rozilik yo‘q. Qo‘lda tekshiruvni so‘rash mumkin.
                </p>
              ) : LivenessFaceScanner ? (
                <Suspense fallback={<LoadingState label="Jonli tekshiruv yuklanmoqda…" />}>
                  <LivenessFaceScanner onSessionComplete={submitCheckInWithLiveness} />
                </Suspense>
              ) : (
                <FaceScanner label="Yuzni skanerlash" onFrame={submitCheckInWithFace} />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
                  Bekor qilish
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={checkIn.isPending}
                  onClick={() => void submitCheckInWithoutFace()}
                >
                  Qo‘lda tekshiruvni so‘rash
                </Button>
              </div>
              {checkIn.isError && (
                <p className="flex items-center gap-2 text-label text-brand-600" role="alert">
                  <AlertCircle size={16} /> Kelish yuborilmadi. Qaytadan urinib ko‘ring yoki qo‘lda
                  tekshiruvni so‘rang.
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-base text-ink-600">
                Ushbu koordinatalar serverga yuboriladi va filial geofensi bilan tekshiriladi.
                Masofa hisobi serverda amalga oshiriladi.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setConfirming(false)}>
                  Bekor qilish
                </Button>
                <Button onClick={() => void submit()} disabled={mutation.isPending}>
                  <CheckCircle2 size={18} /> {mutation.isPending ? "Yuborilmoqda…" : "Yuborish"}
                </Button>
              </div>
              {mutation.isError && (
                <p className="flex items-center gap-2 text-label text-brand-600" role="alert">
                  <AlertCircle size={16} /> Yuborish amalga oshmadi. Qaytadan urinib ko‘ring.
                </p>
              )}
            </>
          )}
        </div>
      </Dialog>
    </section>
  );
}
