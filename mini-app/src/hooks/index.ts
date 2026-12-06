/**Reusable hooks: geolocation, query result normalization, debounce.*/

import { useEffect, useRef, useState } from "react";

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
  const watchRef = useRef<number | null>(null);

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
          setCoordinates(next);
          setStatus("ready");
          resolve(next);
        },
        (positionError) => {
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
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
      );
    });

  useEffect(
    () => () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    },
    [],
  );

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
