import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FaceScanner } from "@/features/faceverification/components/FaceScanner";

describe("FaceScanner", () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.spyOn(HTMLVideoElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => ({ drawImage: vi.fn() }) as never,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,aGVsbG8=",
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens the employee camera and sends one in-memory frame without storing it", async () => {
    const onFrame = vi.fn();
    render(<FaceScanner label="Kelganimni belgilash" onFrame={onFrame} />);

    expect(screen.queryByRole("button", { name: "Kadrni olish" })).toBeNull();
    expect(globalThis.localStorage?.getItem("faceFrame") ?? null).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Kelganimni belgilash" }));

    // The capture button unlocks only once the camera paints its first frame.
    const video = await screen.findByLabelText("Yuz kamera ko‘rinishi");
    fireEvent.loadedData(video);
    expect(await screen.findByRole("button", { name: "Kadrni olish" })).toBeTruthy();
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });

    fireEvent.click(screen.getByRole("button", { name: "Kadrni olish" }));

    await waitFor(() => expect(onFrame).toHaveBeenCalledWith("aGVsbG8="));
    expect(stop).toHaveBeenCalled();
    expect(globalThis.sessionStorage?.getItem("faceFrame") ?? null).toBeNull();
    expect(globalThis.localStorage?.getItem("faceFrame") ?? null).toBeNull();
  });

  it("offers the native photo picker when the live camera cannot start", async () => {
    const onFrame = vi.fn();
    getUserMedia.mockRejectedValue(new DOMException("Denied", "NotAllowedError"));
    render(<FaceScanner label="Kelganimni belgilash" onFrame={onFrame} />);

    fireEvent.click(screen.getByRole("button", { name: "Kelganimni belgilash" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    // iOS Telegram WebView has no camera stream; the file input opens the
    // native front camera instead.
    expect(screen.getByLabelText("Kameradan rasm olish")).toBeTruthy();
    expect(onFrame).not.toHaveBeenCalled();
  });

  it("shows an actionable camera error without sending a frame", async () => {
    const onFrame = vi.fn();
    getUserMedia.mockRejectedValue(new DOMException("Denied", "NotAllowedError"));
    render(<FaceScanner label="Kelganimni belgilash" onFrame={onFrame} />);

    fireEvent.click(screen.getByRole("button", { name: "Kelganimni belgilash" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(onFrame).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Kelganimni belgilash" })).toBeTruthy();
  });
});
