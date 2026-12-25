import { describe, expect, it } from "vitest";

import { zoneOf } from "@/features/attendance/utils/onlineZones";
import type { OnlineTrackingRow } from "@/services/api/attendance";

const row = (over: Partial<OnlineTrackingRow>): OnlineTrackingRow =>
  ({ latest_event: null, live_location: null, ...over }) as OnlineTrackingRow;

describe("online tracking zones", () => {
  it("treats a live location or an inside event as Ofisda", () => {
    expect(zoneOf(row({ live_location: { latitude: 1, longitude: 2 } as never }))).toBe("inside");
    expect(zoneOf(row({ latest_event: { gps_status: "VERIFIED_INSIDE" } as never }))).toBe(
      "inside",
    );
  });

  it("separates outside, missing and unknown honestly", () => {
    expect(zoneOf(row({ latest_event: { gps_status: "OUTSIDE_GEOFENCE" } as never }))).toBe(
      "outside",
    );
    expect(zoneOf(row({}))).toBe("missing");
    expect(zoneOf(row({ latest_event: { gps_status: "LOW_ACCURACY" } as never }))).toBe("unknown");
  });
});
