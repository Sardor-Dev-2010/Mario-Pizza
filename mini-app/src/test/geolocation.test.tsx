/** Stage 18: geolocation permission, timeout and coordinate validation. */

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useGeolocation } from "@/hooks";

function setGeolocation(getCurrentPosition: unknown) {
  Object.defineProperty(navigator, "geolocation", {
    value: { getCurrentPosition },
    configurable: true,
  });
}

describe("geolocation", () => {
  it("uses high accuracy and returns granted coordinates", async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: { latitude: 41.3, longitude: 69.24, accuracy: 20 },
      } as GeolocationPosition),
    );
    setGeolocation(getCurrentPosition);
    const { result } = renderHook(() => useGeolocation());
    let coords: unknown = null;
    await act(async () => {
      coords = await result.current.locate();
    });
    expect(coords).toEqual({ latitude: 41.3, longitude: 69.24, accuracy: 20 });
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true, maximumAge: 0 }),
    );
  });

  it("retries once when the first fix is too coarse and keeps the better one", async () => {
    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((success: PositionCallback) =>
        success({
          coords: { latitude: 41.3, longitude: 69.24, accuracy: 25_000 },
        } as GeolocationPosition),
      )
      .mockImplementationOnce((success: PositionCallback) =>
        success({
          coords: { latitude: 41.31, longitude: 69.25, accuracy: 30 },
        } as GeolocationPosition),
      );
    setGeolocation(getCurrentPosition);
    const { result } = renderHook(() => useGeolocation());
    let coords: unknown = null;
    await act(async () => {
      const pending = result.current.locate();
      await new Promise((resolve) => setTimeout(resolve, 900));
      coords = await pending;
    });
    expect(coords).toEqual({ latitude: 41.31, longitude: 69.25, accuracy: 30 });
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it("keeps an earlier usable fix when the retry fails", async () => {
    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((success: PositionCallback) =>
        success({
          coords: { latitude: 41.3, longitude: 69.24, accuracy: 25_000 },
        } as GeolocationPosition),
      )
      .mockImplementationOnce((_success: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 3, message: "timeout" } as GeolocationPositionError),
      );
    setGeolocation(getCurrentPosition);
    const { result } = renderHook(() => useGeolocation());
    let coords: unknown = null;
    await act(async () => {
      const pending = result.current.locate();
      await new Promise((resolve) => setTimeout(resolve, 900));
      coords = await pending;
    });
    expect(coords).toEqual({ latitude: 41.3, longitude: 69.24, accuracy: 25_000 });
  });

  it("explains a denied permission", async () => {
    setGeolocation(
      vi.fn((_success: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 1, message: "denied" } as GeolocationPositionError),
      ),
    );
    const { result } = renderHook(() => useGeolocation());
    await act(async () => {
      await result.current.locate();
    });
    expect(result.current.error).toMatch(/ruxsat/i);
  });

  it("explains a timeout", async () => {
    setGeolocation(
      vi.fn((_success: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 3, message: "timeout" } as GeolocationPositionError),
      ),
    );
    const { result } = renderHook(() => useGeolocation());
    await act(async () => {
      await result.current.locate();
    });
    expect(result.current.error).toMatch(/vaqti tugadi/i);
  });

  it("rejects zero coordinates instead of using a fallback", async () => {
    setGeolocation(
      vi.fn((success: PositionCallback) =>
        success({ coords: { latitude: 0, longitude: 0, accuracy: 0 } } as GeolocationPosition),
      ),
    );
    const { result } = renderHook(() => useGeolocation());
    await act(async () => {
      await result.current.locate();
    });
    expect(result.current.error).toMatch(/0, 0/);
    expect(result.current.coordinates).toBeNull();
  });
});
