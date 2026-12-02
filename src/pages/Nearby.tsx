import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { FilterId, Range } from '../lib/types';
import { rangesNear, usingDemoData } from '../lib/api';
import { rankRanges } from '../lib/results';
import { useSettings, type Settings } from '../lib/store';
import { useOrigin } from '../lib/useOrigin';
import { RangeCard } from '../components/RangeCard';
import { IconPin } from '../components/Icons';
import { TabBar } from '../components/TabBar';

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'late', label: 'Open late' },
  { id: 'rent', label: 'Rental clubs' },
  { id: 'lit', label: 'Floodlit' },
  { id: 'cov', label: 'Covered bays' },
  { id: 'trk', label: 'Ball tracking' }
];
const RADII = [5, 10, 15, 25, 40];

export default function Nearby() {
  const [settings, setSettings] = useSettings();
  const origin = useOrigin(settings);
  const [filters, setFilters] = useState<Set<FilterId>>(new Set(['late']));
  const [ranges, setRanges] = useState<Range[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!origin.place) return;
    let cancelled = false;
    setRanges(null);
    rangesNear(origin.place, settings.radiusKm)
      .then((r) => { if (!cancelled) { setRanges(r); setError(null); } })
      .catch(() => { if (!cancelled) setError('Couldn’t load ranges. Check your connection and try again.'); });
    return () => { cancelled = true; };
  }, [origin.place?.lat, origin.place?.lng, settings.radiusKm]);

  const results = useMemo(
    () => (ranges && origin.place ? rankRanges(ranges, origin.place, settings.freeFrom, filters) : []),
    [ranges, origin.place, settings.freeFrom, filters]
  );

  const toggle = (id: FilterId) => {
    const next = new Set(filters);
    next.has(id) ? next.delete(id) : next.add(id);
    setFilters(next);
  };
  const update = (patch: Partial<Settings>) => setSettings({ ...settings, ...patch });

  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date());
  const origins = [
    { id: 'here' as const, label: 'Here', show: true },
    { id: 'work' as const, label: 'Work', show: !!settings.work },
    { id: 'home' as const, label: 'Home', show: !!settings.home }
  ].filter((o) => o.show);

  return (
    <div className="shell">
      <div className="scroll">
        <header className="topbar">
          <div className="brand"><span className="ball" aria-hidden="true" />Last Ball</div>
          <Link className="pill-btn" to="/places" aria-label="Set home and work">
            <IconPin /><span>{origin.place?.label ?? (origin.status === 'denied' ? 'Set a location' : 'Locating…')}</span>
          </Link>
        </header>

        {usingDemoData && <div className="notice">Demo mode: fictional Dubai ranges. Connect Supabase to load real data.</div>}

        <section className="pad" style={{ paddingTop: 22 }}>
          <p className="small muted" style={{ margin: '0 0 8px', fontWeight: 500 }}>{today}</p>
          <h1 className="h-display">Ranges still open <span className="accent-blue">after work</span></h1>
        </section>

        <section className="pad stats" style={{ paddingTop: 16 }}>
          <div className="stat">
            <label htmlFor="free-from">Free from</label>
            <input id="free-from" type="time" value={settings.freeFrom} onChange={(e) => e.target.value && update({ freeFrom: e.target.value })} />
          </div>
          <div className="stat">
            <label htmlFor="radius">Within</label>
            <select id="radius" value={settings.radiusKm} onChange={(e) => update({ radiusKm: Number(e.target.value) })}>
              {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
            </select>
          </div>
        </section>

        {origins.length > 1 && (
          <section className="pad" style={{ paddingTop: 10 }}>
            <div className="seg" role="group" aria-label="Search from" style={{ gridTemplateColumns: `repeat(${origins.length}, minmax(0, 1fr))` }}>
              {origins.map((o) => (
                <button key={o.id} aria-pressed={settings.origin === o.id} onClick={() => update({ origin: o.id })}>From {o.label.toLowerCase()}</button>
              ))}
            </div>
          </section>
        )}

        <nav className="rail" aria-label="Filters">
          {FILTERS.map((f) => (
            <button key={f.id} className="chip" aria-pressed={filters.has(f.id)} onClick={() => toggle(f.id)}>{f.label}</button>
          ))}
        </nav>

        <div className="pad" style={{ paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>
            {ranges ? `${results.length} ${results.length === 1 ? 'range' : 'ranges'} you can make` : ''}
          </span>
          <span className="small muted">Longest session first</span>
        </div>

        <main className="list">
          {origin.status === 'denied' && (
            <div className="empty">We couldn&rsquo;t get your location. <Link to="/places" style={{ textDecoration: 'underline' }}>Set work or home</Link> to search from there.</div>
          )}
          {error && <div className="empty">{error}</div>}
          {!ranges && origin.place && !error && <p className="small muted">Finding ranges&hellip;</p>}
          {results.map((r) => <RangeCard key={r.range.id} r={r} />)}
          {ranges && results.length === 0 && !error && (
            <div className="empty">Nothing matches every filter. Try dropping one, or widen the distance.</div>
          )}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
