import { describe, expect, it } from "vitest";

import { EMPTY_TEXT, formatRange } from "@/utils/format";

describe("format", () => {
  it("uses a human absent value", () => expect(EMPTY_TEXT).toBe("yo‘q"));
  it("uses words instead of a dash for ranges", () => {
    expect(formatRange("2026-12-09", "2026-12-11")).toBe("2026-12-09 dan 2026-12-11 gacha");
  });
});
