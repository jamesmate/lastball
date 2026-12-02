import type { Place } from './types';

/**
 * Address search via Photon (komoot), a free OpenStreetMap geocoder.
 * Fine for a prototype; swap for Mapbox/Google Places before launch for
 * better coverage and an SLA.
 */
export async function searchPlaces(q: string, near?: { lat: number; lng: number }): Promise<Place[]> {
  const query = q.trim();
  if (query.length < 3) return [];
  const params = new URLSearchParams({ q: query, limit: '5', lang: 'en' });
  if (near) {
    params.set('lat', String(near.lat));
    params.set('lon', String(near.lng));
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params}`);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    features: { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> }[];
  };
  return json.features.map((f) => {
    const p = f.properties;
    const label = [p.name, p.street, p.district ?? p.city, p.country].filter(Boolean).join(', ');
    return { label: label || query, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
  });
}

export function currentPosition(timeoutMs = 8000): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 5 * 60_000 }
    );
  });
}
