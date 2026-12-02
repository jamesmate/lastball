import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Range } from '../lib/types';
import { rangesNear } from '../lib/api';
import { rankRanges } from '../lib/results';
import { useSettings, useTrips } from '../lib/store';
import { RangeCard } from '../components/RangeCard';
import { IconBack } from '../components/Icons';

export default function TripRanges() {
  const { id } = useParams();
  const [trips] = useTrips();
  const [settings] = useSettings();
  const trip = trips.find((t) => t.id === id);
  const [ranges, setRanges] = useState<Range[] | null>(null);

  useEffect(() => {
    if (trip) rangesNear(trip.base, settings.radiusKm).then(setRanges).catch(() => setRanges([]));
  }, [trip?.base.lat, trip?.base.lng, settings.radiusKm]);

  const results = useMemo(
    () => (trip && ranges ? rankRanges(ranges, trip.base, settings.freeFrom, new Set(), new Date(trip.start)) : []),
    [trip, ranges, settings.freeFrom]
  );

  if (!trip) return <div className="shell pad" style={{ paddingTop: 40 }}><p>Trip not found.</p><Link className="btn-outline" to="/trips">Back to trips</Link></div>;

  return (
    <div className="shell">
      <div className="scroll">
        <header className="topbar" style={{ paddingTop: 16 }}>
          <Link to="/trips" className="icon-btn" aria-label="Back to trips"><IconBack /></Link>
        </header>
        <section className="pad" style={{ paddingTop: 12 }}>
          <h1 className="h-page">{trip.city}</h1>
          <p className="small muted" style={{ margin: '8px 0 0' }}>From {trip.base.label} · free from {settings.freeFrom} · within {settings.radiusKm} km</p>
        </section>
        <main className="list" style={{ paddingTop: 16 }}>
          {!ranges && <p className="small muted">Finding ranges&hellip;</p>}
          {results.map((r) => <RangeCard key={r.range.id} r={r} />)}
          {ranges && results.length === 0 && <div className="empty">No ranges in our data near here yet.</div>}
        </main>
      </div>
    </div>
  );
}
