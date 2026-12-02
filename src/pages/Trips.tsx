import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Place, Range, Trip } from '../lib/types';
import { rangesNear } from '../lib/api';
import { rankRanges } from '../lib/results';
import { fmt } from '../lib/time';
import { useSettings, useTrips } from '../lib/store';
import { PlaceField } from '../components/PlaceField';
import { IconPin, IconPlus, IconTrash } from '../components/Icons';
import { TabBar } from '../components/TabBar';

const FINISH = ['17:00', '18:00', '19:00', '20:00'];
const TINTS = ['var(--blue-panel)', 'var(--coral-panel)', 'var(--surface)'];

const dateRange = (a: string, b: string) => {
  const f = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
  return `${f.format(new Date(a))} – ${f.format(new Date(b))}`;
};

function TripCard({ trip, finish, tint, onDelete }: { trip: Trip; finish: string; tint: string; onDelete: () => void }) {
  const [ranges, setRanges] = useState<Range[] | null>(null);
  useEffect(() => { rangesNear(trip.base, 15).then(setRanges).catch(() => setRanges([])); }, [trip.base.lat, trip.base.lng]);
  const ok = ranges ? rankRanges(ranges, trip.base, finish, new Set(['late']), new Date(trip.start)) : [];
  const best = ok[0];
  return (
    <div className="panel" style={{ background: tint, position: 'relative' }}>
      <Link to={`/trips/${trip.id}`} style={{ display: 'block' }}>
        <div className="card-row">
          <div style={{ minWidth: 0 }}>
            <div className="tiny muted" style={{ fontWeight: 500 }}>{dateRange(trip.start, trip.end)}</div>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: -0.8, marginTop: 2 }}>{trip.city}</div>
            <div className="small muted" style={{ marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{trip.base.label}</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: -1.2, lineHeight: 1 }}>{ranges ? ok.length : '…'}</div>
            <div className="tiny muted" style={{ marginTop: 2 }}>{ok.length === 1 ? 'range open late' : 'ranges open late'}</div>
          </div>
        </div>
        <div className="small" style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(27,26,24,0.1)' }}>
          {!ranges ? 'Checking ranges…' : best ? `Latest: ${best.range.name} · last ball ${fmt(best.lastBall ?? 0)}` : `Nothing open long enough after ${finish}. Try a morning session.`}
        </div>
      </Link>
      <button className="icon-btn" onClick={onDelete} aria-label={`Delete ${trip.city} trip`} style={{ position: 'absolute', right: 6, bottom: 6, background: 'transparent', color: 'var(--text-2)' }}>
        <IconTrash />
      </button>
    </div>
  );
}

function AddTrip({ onAdd, onCancel }: { onAdd: (t: Trip) => void; onCancel: () => void }) {
  const [base, setBase] = useState<Place | null>(null);
  const [city, setCity] = useState('');
  const todayIso = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState(todayIso);
  const [end, setEnd] = useState(todayIso);
  const valid = base && city.trim() && start && end && end >= start;
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="stat" style={{ background: 'var(--surface)' }}>
        <label htmlFor="trip-city">Trip name</label>
        <input id="trip-city" value={city} placeholder="e.g. Hong Kong" onChange={(e) => setCity(e.target.value)} style={{ fontSize: 16 }} />
      </div>
      <div className="field-card" style={{ boxShadow: 'none', background: 'var(--surface)' }}>
        <PlaceField label="Staying at" placeholder="Hotel or area" value={base}
          glyph={<IconPin />} glyphStyle={{ background: 'var(--ink-deep)', color: 'var(--bg)' }}
          onChange={(p) => { setBase(p); if (p && !city) setCity(p.label.split(',').slice(-2, -1)[0]?.trim() ?? ''); }} />
      </div>
      <div className="stats">
        <div className="stat"><label htmlFor="trip-start">From</label><input id="trip-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} style={{ fontSize: 16 }} /></div>
        <div className="stat"><label htmlFor="trip-end">To</label><input id="trip-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} style={{ fontSize: 16 }} /></div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn-outline" style={{ flex: 1 }} onClick={onCancel}>Cancel</button>
        <button className="btn-ink" style={{ flex: 1, opacity: valid ? 1 : 0.4 }} disabled={!valid}
          onClick={() => valid && onAdd({ id: crypto.randomUUID(), city: city.trim(), start, end, base: base! })}>Add trip</button>
      </div>
    </div>
  );
}

export default function Trips() {
  const [trips, setTrips] = useTrips();
  const [settings, setSettings] = useSettings();
  const [adding, setAdding] = useState(false);
  const finish = FINISH.includes(settings.freeFrom) ? settings.freeFrom : null;
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = trips.filter((t) => t.end >= todayIso).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <div className="shell">
      <div className="scroll" style={{ paddingBottom: 16 }}>
        <section className="pad" style={{ paddingTop: 24 }}>
          <span className="eyebrow" style={{ background: 'var(--rust)' }}>Trip mode</span>
          <h1 className="h-page" style={{ fontSize: 38, letterSpacing: -1.5, marginTop: 12 }}>Know your range <span className="accent-rust">before you land</span></h1>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.5 }}>Add a work trip and your usual finish time. We&rsquo;ll line up the ranges still open when you get out.</p>
        </section>

        <section className="pad" style={{ paddingTop: 18 }}>
          <div className="small muted" style={{ fontWeight: 500, marginBottom: 8 }}>I usually finish work at</div>
          <div className="seg" role="group" aria-label="Finish time" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
            {FINISH.map((t) => (
              <button key={t} aria-pressed={finish === t} onClick={() => setSettings({ ...settings, freeFrom: t })} style={{ fontSize: 14 }}>{t}</button>
            ))}
          </div>
        </section>

        <section className="list" style={{ paddingTop: 18 }}>
          {adding && <AddTrip onCancel={() => setAdding(false)} onAdd={(t) => { setTrips([...trips, t]); setAdding(false); }} />}
          {upcoming.map((t, i) => (
            <TripCard key={t.id} trip={t} finish={settings.freeFrom} tint={TINTS[i % TINTS.length]}
              onDelete={() => setTrips(trips.filter((x) => x.id !== t.id))} />
          ))}
          {!adding && upcoming.length === 0 && <div className="empty">No trips yet. Add your next work trip to see where you can hit balls after work.</div>}
        </section>
      </div>

      {!adding && (
        <div className="footer-bar" style={{ borderTop: '1px solid var(--hairline-soft)' }}>
          <button className="btn-primary" onClick={() => setAdding(true)}><IconPlus />Add a trip</button>
        </div>
      )}
      <TabBar />
    </div>
  );
}
