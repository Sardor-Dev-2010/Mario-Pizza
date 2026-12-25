/**Live GPS map built from real attendance events (OpenStreetMap tiles, no API key).*/

import "leaflet/dist/leaflet.css";

import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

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

export interface MapLegendItem {
  label: string;
  count: number;
  tone: "inside" | "outside" | "missing" | "unknown";
}

const LEGEND_DOT: Record<MapLegendItem["tone"], string> = {
  inside: "bg-indigo",
  outside: "bg-late",
  missing: "bg-absent",
  unknown: "bg-off",
};

export function LiveGpsMap({
  rows,
  legend = [],
}: {
  rows: OnlineTrackingRow[];
  legend?: MapLegendItem[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<LeafletLayerGroup | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const fittedRef = useRef(false);
  const latlngsRef = useRef<Array<[number, number]>>([]);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  const points = useMemo(
    () =>
      rows
        .map((row) => {
          if (row.live_location) {
            return {
              row,
              lat: row.live_location.latitude,
              lon: row.live_location.longitude,
              accuracy: row.live_location.accuracy_meters,
              // Already human text: never run it through statusLabel().
              statusText: "Jonli joylashuv",
              event: "",
              color: "#5b4fe9",
            };
          }
          const event = row.latest_event;
          if (event?.latitude == null || event?.longitude == null) return null;
          return {
            row,
            lat: Number(event.latitude),
            lon: Number(event.longitude),
            accuracy: null as number | null,
            statusText: statusLabel(event.gps_status),
            event: event.event_type,
            // Same colour language as the legend: inside indigo, outside amber.
            color:
              event.gps_status === "VERIFIED_INSIDE"
                ? "#5b4fe9"
                : event.gps_status === "OUTSIDE_GEOFENCE"
                  ? "#b45309"
                  : "#475569",
          };
        })
        .filter((point): point is NonNullable<typeof point> => point !== null),
    [rows],
  );

  // Create the map exactly once. Rebuilding it on every poll destroyed the
  // user's zoom and pan position.
  useEffect(() => {
    let cancelled = false;
    void import("leaflet")
      .then((L) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        // Our own controls sit above the map; the default Leaflet zoom control
        // would duplicate them (and the OSM attribution must stay visible).
        const map = L.map(containerRef.current, {
          scrollWheelZoom: false,
          zoomControl: false,
        }).setView([41.2995, 69.2401], 11);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        leafletRef.current = L;
        mapRef.current = map;
        markersRef.current = L.layerGroup().addTo(map);
        setReady(true);
      })
      .catch(() => setMapError(true));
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
      if (point.accuracy && point.accuracy > 0 && typeof L.circle === "function") {
        L.circle([point.lat, point.lon], {
          radius: point.accuracy,
          color: point.color,
          weight: 1,
          fillColor: point.color,
          fillOpacity: 0.1,
        }).addTo(markers);
      }
      L.circleMarker([point.lat, point.lon], {
        radius: 8,
        color: "#ffffff",
        weight: 2,
        fillColor: point.color,
        fillOpacity: 0.9,
      })
        .bindPopup(
          buildPopup(
            point.row.full_name,
            point.row.branch_name,
            point.statusText,
            point.event ? statusLabel(point.event) : undefined,
          ),
        )
        .addTo(markers);
    });
    latlngsRef.current = latlngs;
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
      {/* The map is always visible: an empty day still shows the working area,
          and a hidden map looked like a broken page. */}
      <div className="relative isolate overflow-hidden rounded-card border border-fog bg-mist shadow-1">
        <div
          ref={containerRef}
          className="h-[300px] w-full md:h-[380px]"
          role="region"
          aria-label="Xodimlarning oxirgi GPS hodisalari xaritasi. Nuqtalar ustiga bosib ma’lumotni ko‘ring; to‘liq ro‘yxat quyidagi jadvalda."
        />
        {points.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-[900] flex items-center justify-center p-4">
            <p className="max-w-[38ch] rounded-input bg-white/95 px-4 py-3 text-center text-label text-ink-600 shadow-1">
              Hozircha koordinatali hodisa yo‘q. Xarita xodim joylashuvi yuborilganda to‘ladi.
            </p>
          </div>
        )}
        {legend.length > 0 && (
          <div className="absolute bottom-3 left-3 z-[1000] rounded-input border border-fog bg-white/95 px-3 py-2 shadow-1">
            <p className="text-caption font-semibold text-ink">Bugun</p>
            <ul className="mt-1 space-y-1">
              {legend.map((item) => (
                <li key={item.label} className="flex items-center gap-2 text-caption text-ink-600">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-pill ${LEGEND_DOT[item.tone]}`}
                  />
                  <span className="flex-1">{item.label}</span>
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1">
          <button
            type="button"
            aria-label="Xaritani kattalashtirish"
            onClick={() => mapRef.current?.zoomIn()}
            className="grid min-h-11 min-w-11 place-items-center rounded-input border border-fog bg-white text-ink shadow-1 hover:bg-mist"
          >
            <Plus size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Xaritani kichiklashtirish"
            onClick={() => mapRef.current?.zoomOut()}
            className="grid min-h-11 min-w-11 place-items-center rounded-input border border-fog bg-white text-ink shadow-1 hover:bg-mist"
          >
            <Minus size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Barcha nuqtalarni ko‘rsatish"
            disabled={points.length === 0}
            onClick={() => {
              const map = mapRef.current;
              const latlngs = latlngsRef.current;
              if (!map || !latlngs.length) return;
              if (latlngs.length > 1) map.fitBounds(latlngs, { padding: [28, 28] });
              else map.setView(latlngs[0], 14);
            }}
            className="grid min-h-11 min-w-11 place-items-center rounded-input border border-fog bg-white text-ink shadow-1 hover:bg-mist disabled:cursor-not-allowed disabled:text-ink-400"
          >
            <LocateFixed size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {mapError && (
        <p className="mt-2 text-label text-absent" role="alert">
          Xarita yuklanmadi. Joylashuv ma’lumotlari yuqoridagi jadvalda ko‘rsatilgan.
        </p>
      )}
      {points.length > 0 && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-600">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-pill border-2 border-white bg-indigo shadow-1"
              />
              Ofis hududida
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-pill border-2 border-white bg-late shadow-1"
              />
              Tashqarida
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-pill border-2 border-white bg-off shadow-1"
              />
              Aniqlanmagan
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
