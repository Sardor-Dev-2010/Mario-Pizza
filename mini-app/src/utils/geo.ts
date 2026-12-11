/**GPS helpers shared by attendance flows.*/

const COORDINATE_SCALE = 1_000_000;

/**
 * Backend stores latitude/longitude as Decimal(9, 6). Browsers return far more
 * precision, which DRF rejects with "no more than 6 decimal places", so every
 * outgoing coordinate is rounded to the stored precision.
 */
export function toBackendCoordinate(value: number): number {
  return Math.round(value * COORDINATE_SCALE) / COORDINATE_SCALE;
}
