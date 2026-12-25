/**Address geocoding via OpenStreetMap Nominatim (no API key, low volume only).

Browser requests cannot set a User-Agent, so the referrer identifies the app.
Failures are silent and return null: the map stays usable without geocoding.
*/

export interface GeocodeResult {
  latitude: string;
  longitude: string;
  displayName: string;
}

const ENDPOINT = "https://nominatim.openstreetmap.org/search";

export async function geocodeAddress(address: string): Promise<GeocodeResult | null> {
  const query = address.trim();
  if (query.length < 3) return null;
  try {
    const url = `${ENDPOINT}?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const rows = (await response.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return {
      latitude: Number(rows[0].lat).toFixed(6),
      longitude: Number(rows[0].lon).toFixed(6),
      displayName: rows[0].display_name,
    };
  } catch {
    return null;
  }
}
