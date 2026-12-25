/**Branch geofence can be filled from the device's own position.*/

import { describe, expect, it } from "vitest";

import { currentCoordinates } from "@/utils/geo";

function setGeolocation(getCurrentPosition: unknown) {
  Object.defineProperty(navigator, "geolocation", {
    value: { getCurrentPosition },
    configurable: true,
  });
}

describe("currentCoordinates", () => {
  it("returns form-ready six-decimal strings", async () => {
    setGeolocation((success: PositionCallback) =>
      success({
        coords: { latitude: 41.31108123456, longitude: 69.2405619876, accuracy: 15 },
      } as GeolocationPosition),
    );
    await expect(currentCoordinates()).resolves.toEqual({
      latitude: "41.311081",
      longitude: "69.240562",
    });
  });

  it("resolves null when permission is denied", async () => {
    setGeolocation((_success: PositionCallback, error: PositionErrorCallback) =>
      error({ code: 1, message: "denied" } as GeolocationPositionError),
    );
    await expect(currentCoordinates()).resolves.toBeNull();
  });
});
