/**Zone of one online-tracking row, shared by the map legend and the filters.*/

import type { OnlineTrackingRow } from "@/services/api/attendance";

export type Zone = "all" | "inside" | "outside" | "missing" | "unknown";

export function zoneOf(row: OnlineTrackingRow): Exclude<Zone, "all"> {
  if (row.live_location) return "inside";
  const gps = row.latest_event?.gps_status;
  if (gps === "VERIFIED_INSIDE") return "inside";
  if (gps === "OUTSIDE_GEOFENCE") return "outside";
  if (!row.latest_event) return "missing";
  return "unknown";
}
