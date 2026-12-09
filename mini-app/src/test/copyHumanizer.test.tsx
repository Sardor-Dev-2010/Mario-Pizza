import { describe, expect, it } from "vitest";

import { humanizedCopy } from "@/utils/copy";

describe("humanized copy", () => {
  it("has no AI punctuation or straight Uzbek apostrophes", () => {
    const values = Object.values(humanizedCopy).map(String);
    expect(values.some((v) => v.includes("—") || v.includes("–"))).toBe(false);
    expect(values.some((v) => v.includes("'"))).toBe(false);
  });

  it("uses the video field name for additional phone", () => {
    expect(humanizedCopy.additionalPhone).toBe("Qo‘shimcha raqam");
  });
});
