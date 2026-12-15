/**Live GPS map built from real attendance events (OpenStreetMap tiles, no API key).*/

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef } from "react";

import type { OnlineTrackingRow } from "@/services/api/attendance";

type LeafletMap = import("leaflet").Map;

export function LiveGpsMap({ rows }: { rows: OnlineTrackingRow[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);

  const points = useMemo(
    () =>
      rows
        .map((row) => {
          if (row.live_location) {
            return {
              row,
              lat: row.live_location.latitude,
              lon: row.live_location.longitude,
              status: "Jonli joylashuv",
              event: "",
            };
          }
          const event = row.latest_event;
          if (event?.latitude == null || event?.longitude == null) return null;
          return {
            row,
            lat: Number(event.latitude),
            lon: Number(event.longitude),
            status: event.gps_status,
            event: event.event_type,
          };
        })
        .filter((point): point is NonNullable<typeof point> => point !== null),
    [rows],
  );

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(
        [41.2995, 69.2401],
        11,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      const latlngs: Array<[number, number]> = [];
      points.forEach((point) => {
        latlngs.push([point.lat, point.lon]);
        L.circleMarker([point.lat, point.lon], {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: "#6060E0",
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<strong>${point.row.full_name}</strong><br>${point.row.branch_name}<br>${point.status}${point.event ? `<br>${point.event}` : ""}`,
          )
          .addTo(map);
      });
      if (latlngs.length > 1) {
        map.fitBounds(latlngs, { padding: [28, 28] });
      } else if (latlngs.length === 1) {
        map.setView(latlngs[0], 14);
      }
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [points]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="h-[360px] w-full rounded-input border border-fog bg-mist"
        role="img"
        aria-label="Xodimlarning oxirgi GPS hodisalari xaritasi"
      />
      {points.length === 0 ? (
        <p className="text-caption text-ink-600">
          Hali GPS koordinatasi bo‘lgan hodisa yo‘q. Xodim kelish/ketish qilganda nuqta paydo
          bo‘ladi.
        </p>
      ) : null}
    </div>
  );
}
