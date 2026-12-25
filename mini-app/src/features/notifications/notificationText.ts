/**Human Uzbek text for notification rows.

New notifications are written in Uzbek by the server. Rows created before
that fix still carry machine text such as
`2026-12-20 CHECK_IN LOCATION_UNAVAILABLE`, so the same sentence is rebuilt
here instead of showing raw enum keys.
*/

import { formatDate } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

const LEGACY_BODY = /^(\d{4}-\d{2}-\d{2})\s+(CHECK_IN|CHECK_OUT)\s+([A-Z_]+)$/;

export function notificationBodyUz(body: string | null | undefined): string {
  if (!body) return "—";
  const match = body.trim().match(LEGACY_BODY);
  if (!match) return body;
  const [, date, kind, gps] = match;
  const event = kind === "CHECK_IN" ? "Kelish" : "Ketish";
  const needsReview = gps !== "VERIFIED_INSIDE";
  return `${formatDate(date)} · ${event}: ${statusLabel(gps)}.${needsReview ? " Menejer tasdiqlashi kerak." : ""}`;
}
