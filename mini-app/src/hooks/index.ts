/**Reusable hooks: geolocation, query result normalization, debounce.*/

import { useEffect, useState } from "react";

import type { Paginated } from "@/types/api";

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export function useGeolocation() {
  const [status, setStatus] = useState<"idle" | "locating" | "ready" | "error">("idle");
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);

  const locate = (): Promise<Coordinates | null> =>
    new Promise((resolve) => {
      if (!("geolocation" in navigator)) {
        setStatus("error");
        setError("Bu qurilmada joylashuv xizmati mavjud emas.");
        resolve(null);
        return;
      }
      setStatus("locating");
      setError(null);
      // The first fix is often a coarse network estimate; one retry usually
      // lands on the GPS fix a few seconds later. The best reading wins.
      let best: Coordinates | null = null;
      const attempt = (left: number) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const next = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            };
            if (next.latitude === 0 && next.longitude === 0) {
              setStatus("error");
              setError("Joylashuv aniqlanmadi (0, 0). Qaytadan urinib ko‘ring.");
              resolve(null);
              return;
            }
            if (!best || next.accuracy < best.accuracy) best = next;
            if (best.accuracy > 1000 && left > 0) {
              setTimeout(() => attempt(left - 1), 800);
              return;
            }
            setCoordinates(best);
            setStatus("ready");
            resolve(best);
          },
          (positionError) => {
            // A failed retry still keeps an earlier usable fix.
            if (best) {
              setCoordinates(best);
              setStatus("ready");
              resolve(best);
              return;
            }
            setStatus("error");
            setError(
              positionError.code === 1
                ? "Joylashuvga ruxsat berilmagan. Brauzer sozlamalarida ruxsatni yoqing."
                : positionError.code === 3
                  ? "Joylashuv olish vaqti tugadi. Qaytadan urinib ko‘ring."
                  : "Joylashuv olish imkoni yo‘q.",
            );
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: left > 0 ? 12_000 : 8_000, maximumAge: 0 },
        );
      };
      attempt(1);
    });

  return { status, coordinates, error, locate };
}

export function asRows<T>(data: Paginated<T> | T[] | undefined): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results;
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
