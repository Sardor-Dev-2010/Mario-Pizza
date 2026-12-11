/**GPS rounding must match the backend Decimal(9, 6) storage.*/

import { describe, expect, it } from "vitest";

import { toBackendCoordinate } from "@/utils/geo";

describe("toBackendCoordinate", () => {
  it("rounds raw browser GPS to six decimals", () => {
    expect(toBackendCoordinate(41.3401091234)).toBe(41.340109);
    expect(toBackendCoordinate(69.3239819876)).toBe(69.323982);
  });

  it("keeps already-short values unchanged", () => {
    expect(toBackendCoordinate(41.2995)).toBe(41.2995);
    expect(toBackendCoordinate(0)).toBe(0);
    expect(toBackendCoordinate(-69.2401)).toBe(-69.2401);
  });

  it("never produces a long binary float tail", () => {
    const rounded = toBackendCoordinate(41.340109999999);
    expect(String(rounded).split(".")[1].length).toBeLessThanOrEqual(6);
  });
});
