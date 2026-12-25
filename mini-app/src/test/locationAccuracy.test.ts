/**A 25 km network fix must never be sent as if it proved branch presence.*/

import { describe, expect, it } from "vitest";

import {
  isUsableCoordinates,
  locationPayload,
  MAX_GPS_ACCURACY_METERS,
} from "@/features/attendance/utils/location";

const FIX = { latitude: 41.311081, longitude: 69.240562, accuracy: 25 };

describe("attendance location payload", () => {
  it("sends rounded coordinates for an accurate fix", () => {
    expect(locationPayload(FIX)).toEqual({
      latitude: 41.311081,
      longitude: 69.240562,
      gps_accuracy_meters: 25,
    });
  });

  it("accepts the exact API limit and rejects anything coarser", () => {
    expect(isUsableCoordinates({ ...FIX, accuracy: MAX_GPS_ACCURACY_METERS })).toBe(true);
    expect(isUsableCoordinates({ ...FIX, accuracy: MAX_GPS_ACCURACY_METERS + 1 })).toBe(false);
    expect(isUsableCoordinates({ ...FIX, accuracy: 25_000 })).toBe(false);
    expect(isUsableCoordinates(null)).toBe(false);
  });
});
