import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { FilterId, Range } from '../lib/types';
import { rangesNear, usingDemoData } from '../lib/api';
import { rankRanges } from '../lib/results';
import { fmtDuration } from '../lib/time';
import { useSettings, type Settings } from '../lib/store';
import { useOrigin } from '../lib/useOrigin';
import { RangeCard } from '../components/RangeCard';
import { RangeMap } from '../components/RangeMap';
import { SearchFrom } from '../components/SearchFrom';
import { IconList, IconMap } from '../components/Icons';
import { TabBar } from '../components/TabBar';
import { Logo, Wordmark } from '../components/Logo';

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

  const { results, unknown } = useMemo(() => {
    if (!ranges || !origin.place) return { results: [], unknown: [] };
    const results = rankRanges(ranges, origin.place, settings.freeFrom, filters);
    // With "Open late" on, ranges with no published hours can't be ranked —
    // show them separately instead of silently dropping them.
    const facilityOnly = new Set([...filters].filter((f) => f !== 'late'));
    const unknown = filters.has('late')
      ? rankRanges(ranges, origin.place, settings.freeFrom, facilityOnly).filter((r) => !r.hoursKnown)
      : [];
    return { results, unknown };
  }, [ranges, origin.place, settings.freeFrom, filters]);

  const toggle = (id: FilterId) => {
    const next = new Set(filters);
    next.has(id) ? next.delete(id) : next.add(id);
    setFilters(next);
  };
  const update = (patch: Partial<Settings>) => setSettings({ ...settings, ...patch });
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date());
  const isMap = settings.view === 'map';

  return (
    <div className="shell">
      <div className="scroll">
        <header className="topbar">
          <div className="brand"><Logo variant="flat" size={30} /><Wordmark size={19} /></div>
          <span className="small muted">{today}</span>
        </header>

        {usingDemoData && <div className="notice">Demo mode: fictional Dubai ranges. Connect Supabase to load real data.</div>}

        <section className="pad" style={{ paddingTop: 20 }}>
          <h1 className="h-display">Ranges still open <span className="accent-blue">after work</span></h1>
        </section>

        <section className="pad" style={{ paddingTop: 16 }}>
          <SearchFrom settings={settings} onChange={update} near={origin.place} />
          {origin.status === 'denied' && settings.origin === 'here' && (
            <p className="small" style={{ margin: '8px 2px 0', color: 'var(--rust-text)' }}>Location is off. Search a place above or add work or home.</p>
          )}
        </section>

        <section className="pad stats" style={{ paddingTop: 10 }}>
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

        <nav className="rail" aria-label="Filters">
          {FILTERS.map((f) => (
            <button key={f.id} className="chip" aria-pressed={filters.has(f.id)} onClick={() => toggle(f.id)}>{f.label}</button>
          ))}
        </nav>

        <div className="pad" style={{ paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>
            {ranges ? `${results.length} ${results.length === 1 ? 'range' : 'ranges'} you can make` : ' '}
          </span>
          <div className="seg" role="group" aria-label="View" style={{ gridTemplateColumns: 'repeat(2, 44px)', padding: 3 }}>
            <button aria-pressed={!isMap} aria-label="List view" onClick={() => update({ view: 'list' })} style={{ height: 34 }}><IconList /></button>
            <button aria-pressed={isMap} aria-label="Map view" onClick={() => update({ view: 'map' })} style={{ height: 34 }}><IconMap /></button>
          </div>
        </div>

        {isMap && origin.place && ranges && (
          <section className="pad" style={{ paddingTop: 10 }}>
            <RangeMap
              origin={origin.place}
              height={440}
              ranges={[
                ...results.map((r) => ({
                  range: r.range, lastBall: r.lastBall,
                  detail: `~${r.driveMins} min${r.window ? ` · ${fmtDuration(r.window)} once there` : ''}`
                })),
                ...unknown.map((r) => ({ range: r.range, lastBall: null, detail: `~${r.driveMins} min`, dim: true }))
              ]}
            />
            <p className="tiny muted" style={{ margin: '8px 2px 0' }}>Lime pins: last ball time, hours look reliable. White: check before you go. ? = hours unknown.</p>
          </section>
        )}

        <main className="list">
          {origin.status === 'denied' && settings.origin === 'here' && !usingDemoData && (
            <div className="empty">We couldn&rsquo;t get your location. Search a hotel or area, or <Link to="/places" style={{ textDecoration: 'underline' }}>add work or home</Link>.</div>
          )}
          {error && <div className="empty">{error}</div>}
          {!ranges && origin.place && !error && <p className="small muted">Finding ranges&hellip;</p>}
          {!isMap && results.map((r) => <RangeCard key={r.range.id} r={r} />)}
          {ranges && results.length === 0 && !error && (
            <div className="empty">Nothing matches every filter. Try dropping one, or widen the distance.</div>
          )}

          {!isMap && unknown.length > 0 && (
            <section style={{ marginTop: 10 }}>
              <h2 className="h-section" style={{ fontSize: 16 }}>Hours not published</h2>
              <p className="small muted" style={{ margin: '-4px 0 10px' }}>These match your filters, but we can&rsquo;t tell if they&rsquo;re open late. Call before you go.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {unknown.map((r) => <RangeCard key={r.range.id} r={r} />)}
              </div>
            </section>
          )}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
