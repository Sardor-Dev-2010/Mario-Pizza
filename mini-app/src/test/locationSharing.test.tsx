import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LocationSharingCard } from "@/features/attendance/components/LocationSharingCard";
import { attendanceApi } from "@/services/api/attendance";

const original = Object.getOwnPropertyDescriptor(navigator, "geolocation");
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (original) Object.defineProperty(navigator, "geolocation", original);
  else Reflect.deleteProperty(navigator, "geolocation");
});

function setup() {
  vi.useFakeTimers();
  const watchPosition = vi.fn<(success: PositionCallback) => void>();
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { watchPosition, getCurrentPosition: watchPosition, clearWatch: vi.fn() },
  });
  const share = vi.spyOn(attendanceApi, "shareLocation").mockResolvedValue({
    sharing: true,
    latitude: 41,
    longitude: 69,
    accuracy_meters: 5,
    updated_at: null,
  });
  const view = render(<LocationSharingCard attendanceId="a" />);
  fireEvent.click(screen.getByRole("switch"));
  const ping = (latitude: number) =>
    act(async () => {
      watchPosition.mock.calls[watchPosition.mock.calls.length - 1][0]({
        coords: { latitude, longitude: 69, accuracy: 5 },
      } as GeolocationPosition);
    });
  return { share, ping, view, watchPosition };
}

it("sends the latest GPS sample at most once per 30 seconds without replaying stale samples", async () => {
  const { share, ping, watchPosition } = setup();
  await ping(41);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(29999);
  });
  expect(watchPosition).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(watchPosition).toHaveBeenCalledTimes(2);
  await ping(42);
  expect(share).toHaveBeenLastCalledWith("a", expect.objectContaining({ latitude: 42 }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000);
  });
  expect(share).toHaveBeenCalledTimes(2);
});

it("ignores delayed callbacks after stopping and requires consent for another session", async () => {
  const { share, ping, view } = setup();
  await ping(41);
  fireEvent.click(screen.getByRole("switch"));
  await ping(42);
  expect(share).toHaveBeenLastCalledWith("a", { sharing: false });
  fireEvent.click(screen.getByRole("switch"));
  view.rerender(<LocationSharingCard attendanceId="b" />);
  expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
});

it("stops server-side sharing when the page unmounts", async () => {
  const { share, ping, view } = setup();
  await ping(41);
  share.mockClear();
  view.unmount();
  await act(async () => {});
  expect(share).toHaveBeenCalledWith("a", { sharing: false });
});
