/**Employee opt-in for live location sharing during an open attendance session.
 * Coordinates are posted at most every 30 seconds; turning it off clears them server-side.*/

import { MapPinned } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { attendanceApi } from "@/services/api/attendance";
import { errorMessage } from "@/services/api/client";
import { formatTime } from "@/utils/format";
import { toBackendCoordinate } from "@/utils/geo";

const SEND_INTERVAL_MS = 30_000;

export function LocationSharingCard({ attendanceId }: { attendanceId: string | null }) {
  const [enabled, setEnabled] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const generation = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef(Promise.resolve());
  const enabledRef = useRef(false);
  const attendanceRef = useRef(attendanceId);

  const cancel = useCallback(() => {
    generation.current++;
    window.clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    attendanceRef.current = attendanceId;
    setEnabled(false);
    setLocating(false);
    setLastSentAt(null);
    setMessage(null);
    return () => {
      cancel();
      // Leaving the page must stop server-side sharing too; otherwise the last
      // coordinates stay visible to managers for up to 10 minutes while the
      // toggle already shows "off".
      if (enabledRef.current && attendanceRef.current) {
        void attendanceApi
          .shareLocation(attendanceRef.current, { sharing: false })
          .catch(() => undefined);
      }
    };
  }, [attendanceId, cancel]);

  const stop = (reason: string | null = null) => {
    cancel();
    const current = generation.current;
    setEnabled(false);
    setLocating(false);
    setMessage(reason);
    if (!attendanceId) return;
    // Clear after the last in-flight update, even if the GPS permission was revoked.
    pending.current = pending.current.then(async () => {
      try {
        await attendanceApi.shareLocation(attendanceId, { sharing: false });
      } catch (error) {
        if (current === generation.current) setMessage(errorMessage(error));
      }
    });
  };

  const start = () => {
    if (!attendanceId) return;
    if (!navigator.geolocation) {
      setMessage("Bu brauzer joylashuvni qo‘llab-quvvatlamaydi.");
      return;
    }
    setLocating(true);
    setLastSentAt(null);
    setMessage("Joylashuv aniqlanmoqda…");
    setEnabled(true);
    const current = ++generation.current;
    const locate = () =>
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (generation.current !== current) return;
          setLocating(false);
          pending.current = pending.current.then(async () => {
            if (generation.current !== current) return;
            try {
              const result = await attendanceApi.shareLocation(attendanceId, {
                sharing: true,
                latitude: toBackendCoordinate(coords.latitude),
                longitude: toBackendCoordinate(coords.longitude),
                accuracy_meters: Math.max(1, Math.round(coords.accuracy)),
              });
              if (generation.current !== current) return;
              setLastSentAt(result.updated_at);
              setMessage(null);
            } catch (error) {
              if (generation.current !== current) return;
              setMessage(errorMessage(error));
            }
            timer.current = window.setTimeout(locate, SEND_INTERVAL_MS);
          });
        },
        (error) => {
          if (generation.current !== current) return;
          if (error.code === error.PERMISSION_DENIED) {
            stop("Joylashuv ruxsati berilmadi. Brauzer sozlamalaridan ruxsat bering.");
            return;
          }
          // Temporary GPS timeout or weak indoor signal: keep sharing alive and retry.
          setLocating(false);
          setMessage("GPS signali zaif, qayta urinilmoqda…");
          timer.current = window.setTimeout(locate, SEND_INTERVAL_MS);
        },
        { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
      );
    locate();
  };

  useEffect(() => {
    if (!enabled || !attendanceId) return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && enabledRef.current) {
        navigator.geolocation?.getCurrentPosition(
          ({ coords }) => {
            if (!enabledRef.current) return;
            void attendanceApi
              .shareLocation(attendanceId, {
                sharing: true,
                latitude: toBackendCoordinate(coords.latitude),
                longitude: toBackendCoordinate(coords.longitude),
                accuracy_meters: Math.max(1, Math.round(coords.accuracy)),
              })
              .then((res) => {
                setLastSentAt(res.updated_at);
                setMessage(null);
              })
              .catch(() => undefined);
          },
          () => undefined,
          { enableHighAccuracy: true, maximumAge: 10_000, timeout: 10_000 },
        );
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled, attendanceId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Onlayn kuzatuv</CardTitle>
        <MapPinned size={18} className="text-ink-600" aria-hidden="true" />
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-base text-ink-600">
          Sahifa ochiq turganda menejer va biznes egasi joylashuvingizni ko‘radi. Har 30 soniyada
          yangi joylashuv so‘raladi. Oxirgi nuqta 10 daqiqagacha ko‘rinadi.
        </p>
        {attendanceId ? (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => (enabled ? stop() : start())}
            className="flex min-h-11 items-center gap-3 rounded-btn text-label font-semibold text-ink"
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-11 items-center rounded-pill p-0.5 transition-colors ${
                enabled ? "justify-end bg-indigo" : "justify-start bg-fog"
              }`}
            >
              <span className="block h-5 w-5 rounded-pill bg-white shadow-1" />
            </span>
            {enabled ? (locating ? "Joylashuv aniqlanmoqda…" : "Yoqilgan") : "O‘chirilgan"}
          </button>
        ) : (
          <p className="text-label text-ink-600">
            Bugun ochiq davomat sessiyasi yo‘q. Kuzatuvni yoqish uchun avval ish boshlang.
          </p>
        )}
        {lastSentAt && enabled && (
          <p className="text-caption text-ink-600">Oxirgi yuborilgan: {formatTime(lastSentAt)}</p>
        )}
        {message && (
          <p className="text-label text-brand-600" role="alert">
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
