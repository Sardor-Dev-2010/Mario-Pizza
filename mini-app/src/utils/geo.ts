/**GPS helpers shared by attendance flows.*/

const COORDINATE_SCALE = 1_000_000;

/**
 * Backend stores latitude/longitude as Decimal(9, 6). Browsers return far more
 * precision, which DRF rejects with "no more than 6 decimal places", so every
 * outgoing coordinate is rounded to the stored precision.
 */
export function toBackendCoordinate(value: number): number {
  return Math.round(value * COORDINATE_SCALE) / COORDINATE_SCALE;
}

/**One-shot device location as form-ready strings; null when unavailable.
 *
 * Lets someone who does not know a branch's coordinates stand at the door
 * and fill the geofence from their own position.
 */
export function currentCoordinates(): Promise<{ latitude: string; longitude: string } | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: toBackendCoordinate(position.coords.latitude).toFixed(6),
          longitude: toBackendCoordinate(position.coords.longitude).toFixed(6),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  });
}
