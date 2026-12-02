import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Place, Range } from '../lib/types';
import { fmt } from '../lib/time';
import { hoursTrust } from '../lib/trust';

export interface MapRange {
  range: Range;
  lastBall: number | null;
  /** Shown under the name in the popup, e.g. "~20 min drive · 3h once you arrive". */
  detail?: string;
  /** Dimmed pins are shown but don't match the current filters. */
  dim?: boolean;
}

interface Props {
  ranges: MapRange[];
  origin?: Place | null;
  work?: Place | null;
  home?: Place | null;
  /** Draw a dashed line from work to home. */
  route?: boolean;
  height?: number | string;
}

// Pins are divIcons so they can carry the last-ball time. Only digits and fixed text go into the HTML.
const pinIcon = (label: string, tone: 'go' | 'check' | 'dim') =>
  L.divIcon({
    className: '',
    html: `<div class="lb-pin lb-pin--${tone}">${label}</div>`,
    iconSize: undefined,
    iconAnchor: [0, 0]
  });

const placeIcon = (kind: 'origin' | 'work' | 'home') =>
  L.divIcon({ className: '', html: `<div class="lb-place lb-place--${kind}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 13);
    else map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

export function RangeMap({ ranges, origin, work, home, route, height = 420 }: Props) {
  const points = useMemo(() => {
    const pts: [number, number][] = ranges.map((r) => [r.range.lat, r.range.lng]);
    [origin, work, home].forEach((p) => p && pts.push([p.lat, p.lng]));
    return pts;
  }, [ranges, origin, work, home]);

  const center: [number, number] = points[0] ?? [25.2, 55.27];

  return (
    <div className="map-wrap" style={{ height }}>
      <MapContainer center={center} zoom={12} zoomControl={false} attributionControl style={{ height: '100%', width: '100%' }}>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          subdomains="abcd"
          maxZoom={19}
        />
        <FitBounds points={points} />
        {route && work && home && (
          <Polyline positions={[[work.lat, work.lng], [home.lat, home.lng]]} pathOptions={{ color: '#1B1A18', weight: 2, dashArray: '4 6', opacity: 0.5 }} />
        )}
        {origin && <Marker position={[origin.lat, origin.lng]} icon={placeIcon('origin')} interactive={false} />}
        {work && <Marker position={[work.lat, work.lng]} icon={placeIcon('work')}><Popup>Work · {work.label}</Popup></Marker>}
        {home && <Marker position={[home.lat, home.lng]} icon={placeIcon('home')}><Popup>Home · {home.label}</Popup></Marker>}
        {ranges.map(({ range, lastBall, detail, dim }) => {
          const known = lastBall != null;
          const tone = dim ? 'dim' : known && hoursTrust(range) !== 'check' ? 'go' : 'check';
          return (
            <Marker key={range.id} position={[range.lat, range.lng]} icon={pinIcon(known ? fmt(lastBall!) : '?', tone)}>
              <Popup>
                <div style={{ fontFamily: 'var(--font)', minWidth: 160 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{range.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', margin: '2px 0 8px' }}>
                    {known ? `Last ball ${fmt(lastBall!)}` : 'Hours unknown'}{detail ? ` · ${detail}` : ''}
                  </div>
                  <Link to={`/range/${encodeURIComponent(range.id)}`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--blue)' }}>View range &rarr;</Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
