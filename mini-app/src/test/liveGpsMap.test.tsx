/**M6: polling must update markers without rebuilding the map (zoom/pan preserved).*/

import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LiveGpsMap } from "@/features/attendance/components/LiveGpsMap";

const mocks = vi.hoisted(() => {
  const mapInstance = {
    setView: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
  };
  mapInstance.setView.mockReturnValue(mapInstance);
  const markerGroup = { addTo: vi.fn(), clearLayers: vi.fn() };
  markerGroup.addTo.mockReturnValue(markerGroup);
  const circle = { bindPopup: vi.fn(), addTo: vi.fn() };
  circle.bindPopup.mockReturnValue(circle);
  return {
    mapInstance,
    markerGroup,
    circle,
    mapFactory: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => markerGroup),
    circleMarker: vi.fn(() => circle),
  };
});

vi.mock("leaflet", () => ({
  map: mocks.mapFactory,
  tileLayer: mocks.tileLayer,
  layerGroup: mocks.layerGroup,
  circleMarker: mocks.circleMarker,
}));

const row = (name: string, latitude: string) =>
  ({
    employee_id: name,
    full_name: name,
    branch_name: "Markaziy",
    session_status: "OPEN",
    open_session: true,
    live_location: null,
    latest_event: {
      event_type: "CHECK_IN",
      gps_status: "VERIFIED_INSIDE",
      latitude,
      longitude: "69.2401",
      occurred_at: "2026-12-15T09:00:00Z",
    },
  }) as never;

describe("LiveGpsMap", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reuses the map and keeps the viewport across data refreshes", async () => {
    const { rerender } = render(<LiveGpsMap rows={[row("A", "41.30"), row("B", "41.31")]} />);
    await waitFor(() => expect(mocks.circle.addTo).toHaveBeenCalled());
    expect(mocks.mapFactory).toHaveBeenCalledTimes(1);
    expect(mocks.mapInstance.fitBounds).toHaveBeenCalledTimes(1);

    rerender(<LiveGpsMap rows={[row("A", "41.30"), row("B", "41.31"), row("C", "41.32")]} />);

    await waitFor(() => expect(mocks.markerGroup.clearLayers).toHaveBeenCalled());
    expect(mocks.mapFactory).toHaveBeenCalledTimes(1);
    expect(mocks.mapInstance.remove).not.toHaveBeenCalled();
    // Zoom/pan is the user's after the first fit; no re-fit on every poll.
    expect(mocks.mapInstance.fitBounds).toHaveBeenCalledTimes(1);
  });

  it("renders employee names as text, never as HTML", async () => {
    const hostile = "<img src=x onerror=alert(1)>";
    render(<LiveGpsMap rows={[row(hostile, "41.30")]} />);
    await waitFor(() => expect(mocks.circle.bindPopup).toHaveBeenCalled());
    const popup = mocks.circle.bindPopup.mock.calls[0][0] as HTMLElement;
    expect(popup).toBeInstanceOf(HTMLElement);
    expect(popup.textContent).toContain(hostile);
    expect(popup.querySelector("img")).toBeNull();
    expect(popup.innerHTML).not.toContain("<img");
  });
});
