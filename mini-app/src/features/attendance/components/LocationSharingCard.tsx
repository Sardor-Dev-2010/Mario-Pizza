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
  const watchRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const coordsRef = useRef<GeolocationCoordinates | null>(null);
  const sendRef = useRef<() => Promise<void>>(async () => {});

  const clearWatchers = useCallback(() => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    intervalRef.current = null;
    coordsRef.current = null;
  }, []);

  const stop = useCallback(
    (notifyServer: boolean) => {
      clearWatchers();
      setEnabled(false);
      setLocating(false);
      if (notifyServer && attendanceId) {
        void attendanceApi
          .shareLocation(attendanceId, { sharing: false })
          .catch((error: unknown) => setMessage(errorMessage(error)));
      }
    },
    [attendanceId, clearWatchers],
  );

  useEffect(() => () => clearWatchers(), [clearWatchers]);
  useEffect(() => {
    if (!attendanceId) stop(false);
  }, [attendanceId, stop]);

  const send = useCallback(async () => {
    const coords = coordsRef.current;
    if (!attendanceId || !coords) return;
    try {
      const result = await attendanceApi.shareLocation(attendanceId, {
        sharing: true,
        latitude: toBackendCoordinate(coords.latitude),
        longitude: toBackendCoordinate(coords.longitude),
        accuracy_meters: Math.max(1, Math.round(coords.accuracy)),
      });
      setLastSentAt(result.updated_at);
      setMessage(null);
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }, [attendanceId]);
  sendRef.current = send;

  const start = () => {
    if (!attendanceId) return;
    if (!("geolocation" in navigator)) {
      setMessage("Bu brauzer joylashuvni qo‘llab-quvvatlamaydi.");
      return;
    }
    setLocating(true);
    setMessage("Joylashuv aniqlanmoqda…");
    setEnabled(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        coordsRef.current = position.coords;
        setLocating(false);
        void sendRef.current();
      },
      (error) => {
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Joylashuv ruxsati berilmadi. Brauzer sozlamalaridan ruxsat bering."
            : "Joylashuv olinmadi. Qaytadan urinib ko‘ring.",
        );
        stop(false);
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
    intervalRef.current = window.setInterval(() => void sendRef.current(), SEND_INTERVAL_MS);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Onlayn kuzatuv</CardTitle>
        <MapPinned size={18} className="text-ink-600" aria-hidden="true" />
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-base text-ink-600">
          Ish vaqtida joylashuvingizni menejerga ko‘rsatish. Har 30 soniyada yangilanadi va
          o‘chirilganda darhol to‘xtaydi.
        </p>
        {attendanceId ? (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => (enabled ? stop(true) : start())}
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
          <p className="text-label text-brand-600" role="status">
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
