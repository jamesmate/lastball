export interface LatLng { lat: number; lng: number }

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export const km = (a: LatLng, b: LatLng): number => {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

/**
 * Rough drive-time estimate from straight-line distance.
 * Road distance ≈ 1.35× crow-flies; average urban speed ≈ 40 km/h; +3 min parking.
 * Replace with a routing API (OSRM, Google Routes, Mapbox) for real numbers.
 */
export const estDriveMins = (a: LatLng, b: LatLng): number =>
  Math.round((km(a, b) * 1.35 / 40) * 60 + 3);

/** Extra minutes a stop at `via` adds to the drive from `from` to `to`. */
export const detourMins = (from: LatLng, via: LatLng, to: LatLng): number =>
  estDriveMins(from, via) + estDriveMins(via, to) - estDriveMins(from, to) - 3;

/** 0 at `from`, 1 at `to`: where `via` sits along the trip (by drive time). */
export const progressAlong = (from: LatLng, via: LatLng, to: LatLng): number => {
  const a = estDriveMins(from, via);
  const b = estDriveMins(via, to);
  return a + b === 0 ? 0.5 : a / (a + b);
};
