import { describe, expect, it } from "vitest";

import { EMPTY_TEXT, formatLongDate, formatRange } from "@/utils/format";

describe("format", () => {
  it("uses a human absent value", () => expect(EMPTY_TEXT).toBe("yo‘q"));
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
});
