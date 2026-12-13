import { describe, expect, it } from "vitest";

import {
  EMPTY_TEXT,
  NO_VALUE,
  displayValue,
  formatAmount,
  formatLongDate,
  formatMoney,
  formatRange,
} from "@/utils/format";

describe("format", () => {
  it("uses one neutral absent value", () => {
    expect(EMPTY_TEXT).toBe(NO_VALUE);
    expect(NO_VALUE).toBe("—");
  });
  it("never turns a valid zero into an empty value", () => {
    expect(displayValue(0)).toBe("0");
    expect(displayValue("0")).toBe("0");
    expect(displayValue(null)).toBe(NO_VALUE);
    expect(displayValue(undefined)).toBe(NO_VALUE);
    expect(displayValue("   ")).toBe(NO_VALUE);
    expect(displayValue("Markaziy")).toBe("Markaziy");
  });
  it("uses words instead of a dash for ranges", () => {
    expect(formatRange("2026-12-09", "2026-12-11")).toBe("2026-12-09 dan 2026-12-11 gacha");
  });
  it("formats long dates in Uzbek", () => {
    expect(formatLongDate(new Date(2026, 11, 11))).toBe("11-dekabr, 2026-yil");
    expect(formatLongDate(new Date(2026, 0, 1))).toBe("1-yanvar, 2026-yil");
  });
  it("falls back for invalid dates", () => {
    expect(formatLongDate("not-a-date")).toBe(EMPTY_TEXT);
  });
  it("formats money through one util", () => {
    expect(formatAmount("3100000")).toBe("3\u00a0100\u00a0000");
    expect(formatMoney("3100000")).toBe("3\u00a0100\u00a0000 UZS");
    expect(formatMoney(50000, "USD")).toBe("50\u00a0000 USD");
    expect(formatMoney(null)).toBe(EMPTY_TEXT);
    expect(formatMoney("not-a-number")).toBe(EMPTY_TEXT);
  });
});
