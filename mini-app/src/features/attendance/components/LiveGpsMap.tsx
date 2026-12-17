/**Live GPS map built from real attendance events (OpenStreetMap tiles, no API key).*/

import "leaflet/dist/leaflet.css";

import { MapPin } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { EmptyState } from "@/components/ui/feedback";

import type { OnlineTrackingRow } from "@/services/api/attendance";
import { statusLabel } from "@/utils/labels";

type LeafletModule = typeof import("leaflet");
type LeafletMap = import("leaflet").Map;
type LeafletLayerGroup = import("leaflet").LayerGroup;

function buildPopup(name: string, branchName: string, status: string, event?: string): HTMLElement {
  // Leaflet's bindPopup accepts an HTMLElement. Build it with textContent so
  // employee/branch names can never be interpreted as HTML (stored XSS).
  const node = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = name;
  node.append(strong, document.createElement("br"), document.createTextNode(branchName));
  node.append(document.createElement("br"), document.createTextNode(status));
  if (event) {
    node.append(document.createElement("br"), document.createTextNode(event));
  }
  return node;
}

export function LiveGpsMap({ rows }: { rows: OnlineTrackingRow[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<LeafletLayerGroup | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const fittedRef = useRef(false);
  const [ready, setReady] = useState(false);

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

  // Create the map exactly once. Rebuilding it on every poll destroyed the
  // user's zoom and pan position.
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
      leafletRef.current = L;
      mapRef.current = map;
      markersRef.current = L.layerGroup().addTo(map);
      setReady(true);
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  // Leaflet's bindPopup accepts an HTMLElement built with textContent (no XSS).
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!ready || !L || !map || !markers) return;
    markers.clearLayers();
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
          buildPopup(
            point.row.full_name,
            point.row.branch_name,
            statusLabel(point.status),
            point.event ? statusLabel(point.event) : undefined,
          ),
        )
        .addTo(markers);
    });
    if (latlngs.length && typeof map.invalidateSize === "function") map.invalidateSize();
    if (!fittedRef.current && latlngs.length) {
      if (latlngs.length > 1) {
        map.fitBounds(latlngs, { padding: [28, 28] });
      } else {
        map.setView(latlngs[0], 14);
      }
      fittedRef.current = true;
    }
  }, [points, ready]);

  return (
    <figure className="space-y-2">
      {points.length === 0 && (
        <EmptyState
          bare
          title="Xaritada ko‘rsatadigan nuqta yo‘q"
          description="Kelish/ketish hodisasida GPS koordinatasi bo‘lganda nuqta paydo bo‘ladi. Hozircha faqat joylashuvsiz yozuvlar mavjud."
          icon={<MapPin size={32} strokeWidth={1.75} />}
        />
      )}
      <div
        className={
          points.length === 0
            ? "hidden"
            : "relative isolate overflow-hidden rounded-card border border-fog bg-mist shadow-1"
        }
      >
        <div
          ref={containerRef}
          className="h-[300px] w-full md:h-[380px]"
          role="img"
          aria-label="Xodimlarning oxirgi GPS hodisalari xaritasi"
        />
      </div>
      {points.length > 0 && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-600">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-pill border-2 border-white bg-indigo shadow-1"
              />
              Xodim joylashuvi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} aria-hidden="true" />
              Nuqta ustiga bosib ma’lumotni ko‘ring
            </span>
          </span>
          <span className="font-mono tabular-nums">{points.length} nuqta</span>
        </figcaption>
      )}
    </figure>
  );
}
