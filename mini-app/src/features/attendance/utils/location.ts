/**GPS payload rules shared by check-in and check-out.
 *
 * The API rejects `gps_accuracy_meters` above 1000 and the branch policy is
 * usually stricter still. A fix that coarse cannot prove presence inside a
 * geofence, so it is reported as "location unavailable" (manual review) rather
 * than as a number that misrepresents certainty or gets a cryptic 400.
 */

import type { Coordinates } from "@/hooks";
import { toBackendCoordinate } from "@/utils/geo";

export const MAX_GPS_ACCURACY_METERS = 1000;

export function isUsableCoordinates(coordinates: Coordinates | null): coordinates is Coordinates {
  return Boolean(coordinates && coordinates.accuracy <= MAX_GPS_ACCURACY_METERS);
}

export function locationPayload(coordinates: Coordinates | null) {
  if (!coordinates) return {};
  return {
    latitude: toBackendCoordinate(coordinates.latitude),
    longitude: toBackendCoordinate(coordinates.longitude),
    gps_accuracy_meters: Math.max(1, Math.round(coordinates.accuracy)),
  };
}
