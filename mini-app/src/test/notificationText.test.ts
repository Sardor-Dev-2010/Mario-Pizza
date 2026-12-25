/**Legacy machine-text notifications are rebuilt as Uzbek sentences.*/

import { describe, expect, it } from "vitest";

import { notificationBodyUz } from "@/features/notifications/notificationText";

describe("notification body", () => {
  it("rewrites the old machine text", () => {
    expect(notificationBodyUz("2026-12-20 CHECK_IN LOCATION_UNAVAILABLE")).toBe(
      "20.12.2026 · Kelish: GPS ma’lumoti yo‘q. Menejer tasdiqlashi kerak.",
    );
    expect(notificationBodyUz("2026-12-19 CHECK_OUT VERIFIED_INSIDE")).toBe(
      "19.12.2026 · Ketish: Ofis hududida.",
    );
  });

  it("keeps the new human text untouched", () => {
    const human = "20.12.2026 · Kelish: GPS ma’lumoti yo‘q. Menejer tasdiqlashi kerak.";
    expect(notificationBodyUz(human)).toBe(human);
    expect(notificationBodyUz("")).toBe("—");
  });
});
