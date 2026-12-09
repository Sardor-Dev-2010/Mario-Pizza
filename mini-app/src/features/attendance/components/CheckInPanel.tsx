/**Signature check-in/out panel: GPS permission, confirmation, pending state.*/

import { AlertCircle, CheckCircle2, Clock3, LocateFixed, MapPin, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { useGeolocation } from "@/hooks";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useCheckIn, useCheckOut } from "../hooks/useAttendance";
import { formatDistance, formatTime } from "@/utils/format";

interface Props {
  mode: "in" | "out";
  branchId: string | null;
  attendanceId: string | null;
  shiftId?: string | null;
  pending?: boolean;
  branchName?: string | null;
}

export function CheckInPanel({
  mode,
  branchId,
  attendanceId,
  shiftId,
  pending,
  branchName,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const idempotency = useIdempotencyKey();
  const geo = useGeolocation();
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();
  const mutation = mode === "in" ? checkIn : checkOut;

  const isIn = mode === "in";
  const label = isIn ? "Kelganimni belgilash" : "Ketganimni belgilash";

  if (!branchId || (!isIn && !attendanceId)) {
    return (
      <section className="rounded-card border border-fog bg-card p-5 shadow-1 md:p-[22px]">
        <p className="text-base text-ink-600">Davomat uchun filial biriktirilgan bo‘lishi kerak.</p>
      </section>
    );
  }

  const submitWithoutLocation = async (
    gpsStatus: "LOCATION_PERMISSION_DENIED" | "LOCATION_UNAVAILABLE",
  ) => {
    const idempotencyKey = idempotency.get();
    if (isIn) {
      await checkIn.mutateAsync({
        branch_id: branchId,
        gps_status: gpsStatus,
        idempotency_key: idempotencyKey,
        ...(shiftId ? { shift_id: shiftId } : {}),
      });
    } else {
      await checkOut.mutateAsync({
        attendance_id: attendanceId!,
        gps_status: gpsStatus,
        idempotency_key: idempotencyKey,
      });
    }
    idempotency.release();
    setConfirming(false);
  };

  const submit = async () => {
    if (!geo.coordinates) return;
    const idempotencyKey = idempotency.get();
    if (isIn) {
      await checkIn.mutateAsync({
        branch_id: branchId,
        latitude: geo.coordinates.latitude,
        longitude: geo.coordinates.longitude,
        gps_accuracy_meters: Math.max(1, Math.round(geo.coordinates.accuracy)),
        idempotency_key: idempotencyKey,
        ...(shiftId ? { shift_id: shiftId } : {}),
      });
    } else {
      await checkOut.mutateAsync({
        attendance_id: attendanceId!,
        latitude: geo.coordinates.latitude,
        longitude: geo.coordinates.longitude,
        gps_accuracy_meters: Math.max(1, Math.round(geo.coordinates.accuracy)),
        idempotency_key: idempotencyKey,
      });
    }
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
            {formatTime(new Date().toISOString())}:
            {String(new Date().getSeconds()).padStart(2, "0")}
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

      <p className="mt-4 max-w-[70ch] text-base text-ink-600">
        Joylashuv faqat davomatni tasdiqlash uchun ishlatiladi. Uni faqat ushbu amal paytida
        so‘raymiz va doimiy kuzatmaymiz.
      </p>

      {geo.error && (
        <div
          className="mt-4 flex items-start gap-2 rounded-input border border-late bg-late-bg p-3 text-label text-late"
          role="alert"
        >
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <span>{geo.error}</span>
        </div>
      )}
      {geo.error && (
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

      <div className="mt-5">
        {pending ? (
          <Button variant="secondary" className="w-full" disabled>
            <Clock3 size={18} /> Tasdiqlash kutilmoqda
          </Button>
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
          <p className="text-base text-ink-600">
            Ushbu koordinatalar serverga yuboriladi va filial geofensi bilan tekshiriladi. Masofa
            hisobi serverda amalga oshiriladi.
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
        </div>
      </Dialog>
    </section>
  );
}
