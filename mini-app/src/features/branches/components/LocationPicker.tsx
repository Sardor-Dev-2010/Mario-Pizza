/**Click-to-pick location map for branch geofences (OpenStreetMap, no API key).

The marker and the radius circle stay in sync with the form fields: clicking the
map or dragging the pin writes the coordinates back through onChange.
*/

import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";

type LeafletModule = typeof import("leaflet");
type LeafletMap = import("leaflet").Map;
type LeafletMarker = import("leaflet").Marker;
type LeafletCircle = import("leaflet").Circle;

const DEFAULT_CENTER: [number, number] = [41.311081, 69.240562]; // Tashkent

export function LocationPicker({
  latitude,
  longitude,
  radius,
  onChange,
}: {
  latitude: string;
  longitude: string;
  radius: number;
  onChange: (latitude: string, longitude: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const circleRef = useRef<LeafletCircle | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const [mapError, setMapError] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Create the map exactly once; the form state drives it afterwards.
  useEffect(() => {
    let cancelled = false;
    void import("leaflet")
      .then((L) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const lat = Number(latitude);
        const lng = Number(longitude);
        const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && latitude !== "";
        const center: [number, number] = hasPoint ? [lat, lng] : DEFAULT_CENTER;
        const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(
          center,
          hasPoint ? 16 : 12,
        );
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        const marker = L.marker(center, { draggable: true }).addTo(map);
        const circle = L.circle(center, { radius: radius || 100 }).addTo(map);
        const commit = (point: { lat: number; lng: number }) => {
          circle.setLatLng(point);
          onChangeRef.current(point.lat.toFixed(6), point.lng.toFixed(6));
        };
        marker.on("dragend", () => commit(marker.getLatLng()));
        map.on("click", (event: import("leaflet").LeafletMouseEvent) => {
          marker.setLatLng(event.latlng);
          commit(event.latlng);
        });
        mapRef.current = map;
        markerRef.current = marker;
        circleRef.current = circle;
        leafletRef.current = L;
      })
      .catch(() => setMapError(true));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map is created once
  }, []);

  // Text inputs (or geocoding) update the pin.
  useEffect(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!markerRef.current || latitude === "" || longitude === "") return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    markerRef.current.setLatLng([lat, lng]);
    circleRef.current?.setLatLng([lat, lng]);
    mapRef.current?.setView([lat, lng]);
  }, [latitude, longitude]);

  useEffect(() => {
    if (circleRef.current && radius > 0) circleRef.current.setRadius(radius);
  }, [radius]);

  return (
    <>
      <div
        ref={containerRef}
        role="application"
        aria-label="Manzil xaritasi: nuqtani bosib yoki sudrab tanlang. Klaviatura uchun quyidagi kenglik va uzunlik maydonlaridan foydalaning."
        className="h-56 w-full rounded-input border border-fog"
      />
      {mapError && (
        <p className="mt-2 text-label text-absent" role="alert">
          Xarita yuklanmadi. Kenglik va uzunlik qiymatlarini qo‘lda kiriting.
        </p>
      )}
    </>
  );
}
