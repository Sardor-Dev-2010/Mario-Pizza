/**Signature check-in/out panel: instant GPS-verified check-in/out with automatic approval.*/

import { toast } from "@/stores/ui";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock3,
  Lock,
  LocateFixed,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { FaceScanner } from "@/features/faceverification/components/FaceScanner";
import { faceApi } from "@/services/api/faceverification";
import { useGeolocation, type Coordinates } from "@/hooks";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useAttendanceSummary, useCheckIn, useCheckOut } from "../hooks/useAttendance";
import { formatDistance, formatTime, formatMinutes } from "@/utils/format";
import type { AttendanceSummary } from "@/types/api";
import { isUsableCoordinates, locationPayload, MAX_GPS_ACCURACY_METERS } from "../utils/location";
import type { AttendanceGPSStatus } from "@/services/api/attendance";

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

type StepState = "done" | "pending" | "active" | "locked";

/**Two-step day timeline: Keldim is always visible, Ketdim unlocks once the
check-in is approved (the server only accepts check-out on an OPEN session).*/
function AttendanceSteps({ summary }: { summary?: AttendanceSummary }) {
  const steps: { key: string; label: string; state: StepState }[] = [
    {
      key: "in",
      label: "Keldim",
      state: summary?.check_in ? "done" : summary?.check_in_pending ? "pending" : "active",
    },
    {
      key: "out",
      label: "Ketdim",
      state: summary?.check_out
        ? "done"
        : summary?.check_out_pending
          ? "pending"
          : summary?.status === "OPEN"
            ? "active"
            : "locked",
    },
  ];
  const copy: Record<StepState, string> = {
    done: "bajarildi",
    pending: "joylashuv menejer tomonidan ko‘rib chiqiladi",
    active: "hozir bajarish mumkin",
    locked: "ish boshlangach faollashadi",
  };
  return (
    <ol className="mt-4 grid grid-cols-2 gap-2" aria-label="Davomat bosqichlari">
      {steps.map((step) => (
        <li
          key={step.key}
          className={
            step.state === "done"
              ? "flex items-center gap-2 rounded-input bg-present-bg px-3 py-2 text-label font-semibold text-present"
              : step.state === "pending"
                ? "flex items-center gap-2 rounded-input bg-late-bg px-3 py-2 text-label font-semibold text-late"
                : step.state === "active"
                  ? "flex items-center gap-2 rounded-input bg-powder px-3 py-2 text-label font-semibold text-ink"
                  : "flex items-center gap-2 rounded-input bg-fog px-3 py-2 text-label font-semibold text-ink-500"
          }
        >
          {step.state === "done" ? (
            <Check size={16} aria-hidden="true" />
          ) : step.state === "pending" ? (
            <Clock3 size={16} aria-hidden="true" />
          ) : step.state === "locked" ? (
            <Lock size={16} aria-hidden="true" />
          ) : (
            <MapPin size={16} aria-hidden="true" />
          )}
          <span>
            {step.label}
            <span className="sr-only">: {copy[step.state]}</span>
          </span>
        </li>
      ))}
    </ol>
  );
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
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [faceReady, setFaceReady] = useState(false);
  const [verifyEventId, setVerifyEventId] = useState<string | null>(null);
  const [outsideGeofence, setOutsideGeofence] = useState(false);
  const [faceReason, setFaceReason] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const idempotency = useIdempotencyKey();
  const geo = useGeolocation();
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();
  const summaryQuery = useAttendanceSummary();
  // A stable handle: safe when the hook is mocked with a minimal object and
  // does not retrigger the polling effect on every render.
  const refetchRef = useRef(summaryQuery?.refetch);
  refetchRef.current = summaryQuery?.refetch;
  const refetchSummary = useCallback(() => void refetchRef.current?.(), []);

  // Face verification runs alongside GPS only when a real template exists.
  useEffect(() => {
    let active = true;
    void Promise.all([faceApi.getConsent(), faceApi.getEnrollment()])
      .then(([consent, enrollment]) => {
        if (active) setFaceReady(Boolean(consent.consent_active && enrollment.has_template));
      })
      .catch(() => {
        if (active) setFaceReady(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const mutation = mode === "in" ? checkIn : checkOut;

  const isIn = mode === "in";
  const label = isIn ? "Keldim" : "Ketdim";

  // After a face check-in the server may approve the event immediately. The
  // mutation result keeps showing the stale PENDING state until the summary is
  // refetched, so keep it fresh while a check-in was just submitted.
  useEffect(() => {
    if (!checkIn.isSuccess || !summary?.record_id) return;
    const timer = window.setInterval(() => void refetchSummary(), 1500);
    return () => window.clearInterval(timer);
  }, [checkIn.isSuccess, summary?.record_id, refetchSummary]);

  if (!branchId || (!isIn && !attendanceId)) {
    return (
      <section className="rounded-card border border-fog bg-card p-5 shadow-1 md:p-[22px]">
        <p className="text-base text-ink-600">Davomat uchun filial biriktirilgan bo‘lishi kerak.</p>
      </section>
    );
  }

  const checkInLocation = (coordinates: Coordinates | null, gpsStatus?: AttendanceGPSStatus) => {
    const usable = isUsableCoordinates(coordinates) ? coordinates : null;
    if (usable) return locationPayload(usable);
    return {
      gps_status: coordinates ? "LOCATION_UNAVAILABLE" : (gpsStatus ?? noLocationStatus(geo.error)),
    };
  };

  const submitCheckIn = async () => {
    if (!branchId) return;
    const idempotencyKey = idempotency.get();
    setActionMessage(null);
    try {
      const coordinates = await geo.locate();
      const result = await checkIn.mutateAsync({
        branch_id: branchId,
        idempotency_key: idempotencyKey,
        ...checkInLocation(coordinates),
        ...(shiftId ? { shift_id: shiftId } : {}),
      });
      const isOutside =
        result?.event?.gps_status === "OUTSIDE_GEOFENCE" && result?.event?.status !== "APPROVED";
      setOutsideGeofence(isOutside);
      setFaceReason(null);
      setVerifyEventId(faceReady ? (result?.event?.id ?? null) : null);
      if (isOutside) {
        setActionMessage(
          faceReady
            ? "Siz filial hududidan tashqaridasiz. Endi yuzingizni skanerlang — so‘rov rahbar tasdig‘iga yuboriladi."
            : "Siz filial hududidan tashqaridasiz. Kelish so‘rovi rahbar tasdig‘iga yuborildi.",
        );
      } else {
        setActionMessage(
          faceReady
            ? "Ish boshlandi. Endi yuzingizni skanerlang yoki rasm yuklang — joylashuv bilan birga tekshiriladi."
            : "Ish boshlandi. Kelish vaqti va joylashuv avtomatik tasdiqlandi.",
        );
      }
      idempotency.release();
    } catch {
      setActionMessage("Kelish yozuvi yuborilmadi. Qaytadan urinib ko‘ring.");
      idempotency.release();
    }
  };

  const verifyFaceFrame = async (frame: string) => {
    if (!verifyEventId) return;
    try {
      const result = await faceApi.verify(verifyEventId, frame);
      if (result.status === "VERIFIED") {
        setVerifyEventId(null);
        setFaceReason(null);
        setActionMessage(
          outsideGeofence
            ? "Yuz tasdiqlandi, lekin joylashuv filial tashqarisida bo‘lgani uchun rahbar tasdig‘i kutilmoqda."
            : "Yuz va joylashuv tasdiqlandi — ish boshlandi.",
        );
        refetchSummary();
      } else {
        setFaceReason(result.reason || "Yuz mos kelmadi. Qayta rasm yuklang.");
        setActionMessage("Yuz tekshiruvi o‘tmadi. Qayta urinib ko‘ring.");
        refetchSummary();
      }
    } catch {
      setFaceReason("Yuz tekshiruvi xatosi. Qayta urinib ko‘ring.");
    }
  };

  const submitWithoutLocation = async (
    gpsStatus: "LOCATION_PERMISSION_DENIED" | "LOCATION_UNAVAILABLE",
  ) => {
    const idempotencyKey = idempotency.get();
    if (isIn) return;
    try {
      await checkOut.mutateAsync({
        attendance_id: attendanceId!,
        gps_status: gpsStatus,
        idempotency_key: idempotencyKey,
      });
    } catch {
      toast.error("Ketish yozuvi yuborilmadi. Qaytadan urinib ko‘ring.");
    } finally {
      idempotency.release();
      setConfirming(false);
    }
  };

  const submit = async () => {
    if (isIn) return;
    if (!geo.coordinates) return;
    const idempotencyKey = idempotency.get();
    try {
      await checkOut.mutateAsync({
        attendance_id: attendanceId!,
        ...checkInLocation(geo.coordinates),
        idempotency_key: idempotencyKey,
      });
    } catch {
      toast.error("Ketish yozuvi yuborilmadi. Qaytadan urinib ko‘ring.");
    } finally {
      idempotency.release();
      setConfirming(false);
    }
  };

  return (
    <section
      className="rounded-card border border-fog bg-card p-4 shadow-1 sm:p-5 md:p-6"
      aria-labelledby="checkin-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold leading-snug text-ink sm:text-sub" id="checkin-title">
            {isIn ? "Ish boshlanishi" : "Ish tugashi"}
          </h2>
          <p className="mt-1 font-mono text-[28px] font-medium tabular-nums text-ink md:text-stat">
            {formatTime(now.toISOString())}:{String(now.getSeconds()).padStart(2, "0")}
          </p>
          <p className="mt-1 truncate text-caption text-ink-600">{branchName ?? "Faol filial"}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {pending ? (
            <StatusBadge tone="late" icon={<Clock3 size={14} aria-hidden="true" />}>
              Joylashuv tekshirilmoqda
            </StatusBadge>
          ) : geo.status === "ready" ? (
            <StatusBadge tone="present" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
              GPS tayyor
            </StatusBadge>
          ) : (
            <StatusBadge tone="off" icon={<MapPin size={14} aria-hidden="true" />}>
              GPS kerak
            </StatusBadge>
          )}
          {geo.coordinates && (
            <span className="font-mono text-[11px] tabular-nums text-ink-600">
              ±{formatDistance(String(geo.coordinates.accuracy))}
            </span>
          )}
        </div>
      </div>

      {summary && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-input bg-brand-600 p-3 text-white lg:grid-cols-3 sm:gap-4 sm:p-4">
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <p className="text-caption">Bugungi smena</p>
            <p className="truncate text-sub tabular-nums">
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
      <AttendanceSteps summary={summary} />
      <div className="mt-4 space-y-1.5 rounded-input bg-ice px-3 py-2 text-caption text-ink-600">
        <p>GPS filial hududi bilan serverda tekshiriladi.</p>
        <p>
          {isIn
            ? "Yuz kadri saqlanmaydi; xohlasangiz qo‘lda tekshiruvni tanlashingiz mumkin."
            : "Jonli kuzatuv faqat sizning roziligingiz bilan ishlaydi."}
        </p>
      </div>

      {geo.error && (
        <div
          className="mt-4 flex items-start gap-2 rounded-input border border-late bg-late-bg p-3 text-label text-late"
          role="alert"
        >
          <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{geo.error}</span>
        </div>
      )}
      {geo.error && !isIn && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={mutation.isPending || pending}
            onClick={() => void geo.locate().catch(() => toast.error("Joylashuv aniqlanmadi."))}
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
          <Button
            type="button"
            variant="secondary"
            onClick={() => void geo.locate().catch(() => toast.error("Joylashuv aniqlanmadi."))}
          >
            Joylashuvni qayta olish
          </Button>
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {pending ? (
          <>
            <Button variant="secondary" className="w-full" disabled>
              <Clock3 size={18} aria-hidden="true" /> Joylashuv tekshirilmoqda
            </Button>
            <p className="text-caption text-ink-600">
              Filial hududidan tashqari yoki past aniqlikda joylashuv aniqlandi. Menejer ko‘rib
              chiqqach holat yangilanadi.
            </p>
          </>
        ) : isIn ? (
          <Button
            className="w-full"
            disabled={checkIn.isPending}
            onClick={() => void submitCheckIn()}
          >
            <MapPin size={18} aria-hidden="true" /> {label}
          </Button>
        ) : (
          <Button
            className="w-full"
            disabled={geo.status === "locating" || mutation.isPending}
            onClick={() =>
              void geo
                .locate()
                .then((coords) => coords && setConfirming(true))
                .catch(() => toast.error("Joylashuv aniqlanmadi."))
            }
          >
            {geo.status === "locating" ? (
              <>
                <LocateFixed size={18} className="animate-spin" aria-hidden="true" /> Joylashuv
                aniqlanmoqda…
              </>
            ) : (
              <>
                <MapPin size={18} aria-hidden="true" /> {label}
              </>
            )}
          </Button>
        )}
      </div>

      {mutation.isSuccess && (
        <div
          className="mt-4 flex items-start gap-3 rounded-input border border-brand-100 bg-brand-50 p-3"
          role="status"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-white text-brand-600">
            <CheckCircle2 size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-label font-semibold text-ink">
              {summary?.status === "OPEN" || summary?.status === "CLOSED"
                ? "Davomat avtomatik tasdiqlandi"
                : "Yuborildi — joylashuv ko‘rib chiqiladi"}
            </p>
            <p className="mt-0.5 text-caption text-ink-600">
              {summary?.status === "OPEN" || summary?.status === "CLOSED"
                ? isIn
                  ? "Ish darhol boshlandi. Kechikish va jarima avtomatik hisoblanadi."
                  : "Ish yakunlandi, ishlangan vaqt avtomatik hisoblandi."
                : "Menejer yoki biznes egasi ko‘rib chiqqach holat yangilanadi."}
            </p>
          </div>
        </div>
      )}
      {actionMessage && (
        <p className="mt-3 text-label text-ink-600" role="status">
          {actionMessage}
        </p>
      )}
      {verifyEventId && (
        <div className="mt-3 space-y-2 rounded-input border border-fog bg-mist p-3">
          <p className="text-label font-semibold text-ink">Yuz tekshiruvi (joylashuv bilan)</p>
          <FaceScanner label="Yuzni skanerlash" onFrame={verifyFaceFrame} />
          {faceReason && (
            <p role="alert" className="text-label text-brand-600">
              {faceReason}
            </p>
          )}
        </div>
      )}
      {checkIn.isError && isIn && (
        <p className="mt-3 flex items-center gap-2 text-label text-brand-600" role="alert">
          <AlertCircle size={16} aria-hidden="true" /> Kelish yozuvi yuborilmadi. Qaytadan urinib
          ko‘ring.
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
              <dd
                className={
                  geo.coordinates.accuracy > MAX_GPS_ACCURACY_METERS
                    ? "text-right font-mono font-semibold text-absent"
                    : "text-right font-mono"
                }
              >
                {formatDistance(String(geo.coordinates.accuracy))}
              </dd>
            </dl>
          )}
          {geo.coordinates && geo.coordinates.accuracy > MAX_GPS_ACCURACY_METERS && (
            <div
              role="alert"
              className="space-y-2 rounded-input border border-late bg-late-bg p-3 text-label text-late"
            >
              <p className="flex items-start gap-2">
                <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Joylashuv aniqligi juda past ({formatDistance(String(geo.coordinates.accuracy))}).
                  Filial chegarasini aniqlab bo‘lmaydi, shuning uchun yozuv qo‘lda ko‘rib chiqishga
                  yuboriladi. Telefonda joylashuvni yoqing, VPN’ni o‘chiring va ochiqroq joyda qayta
                  urinib ko‘ring.
                </span>
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void geo.locate().catch(() => toast.error("Joylashuv aniqlanmadi."))}
              >
                Joylashuvni qayta olish
              </Button>
            </div>
          )}
          <p className="text-base text-ink-600">
            Ushbu koordinatalar serverga yuboriladi va filial geofensi bilan tekshiriladi. Masofa
            hisobi serverda amalga oshiriladi.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void submit()} disabled={mutation.isPending}>
              <CheckCircle2 size={18} aria-hidden="true" />{" "}
              {mutation.isPending ? "Yuborilmoqda…" : "Yuborish"}
            </Button>
          </div>
          {mutation.isError && (
            <p className="flex items-center gap-2 text-label text-brand-600" role="alert">
              <AlertCircle size={16} aria-hidden="true" /> Yuborish amalga oshmadi. Qaytadan urinib
              ko‘ring.
            </p>
          )}
        </div>
      </Dialog>
    </section>
  );
}
