import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Range } from '../lib/types';
import { rangeById, submitVerification, type VerificationAnswer } from '../lib/api';
import { fmt, fmtDuration, hoursFor, isOpenNow, lastBallFor, toMinutes, weekdayIn, windowAfter } from '../lib/time';
import { useSaved, useSettings } from '../lib/store';
import { IconBack, IconBookmark, IconNav } from '../components/Icons';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const yesNo = (v: boolean | null) => (v == null ? 'Not listed' : v ? 'Yes' : 'No');

const ago = (iso: string | null): string => {
  if (!iso) return 'Not yet confirmed by a golfer.';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Last confirmed by a golfer today.';
  return `Last confirmed by a golfer ${days} day${days === 1 ? '' : 's'} ago.`;
};

export default function RangeDetail() {
  const { id = '' } = useParams();
  const [range, setRange] = useState<Range | null | undefined>(undefined);
  const [settings] = useSettings();
  const [saved, setSaved] = useSaved();
  const [answered, setAnswered] = useState<VerificationAnswer | null>(null);
  const [showIssues, setShowIssues] = useState(false);

  useEffect(() => { rangeById(id).then(setRange).catch(() => setRange(null)); }, [id]);

  if (range === undefined) return <div className="shell"><p className="pad muted" style={{ paddingTop: 40 }}>Loading&hellip;</p></div>;
  if (range === null) {
    return (
      <div className="shell pad" style={{ paddingTop: 40 }}>
        <p>We couldn&rsquo;t find that range.</p>
        <Link to="/" className="btn-outline">Back to nearby</Link>
      </div>
    );
  }

  const now = new Date();
  const today = weekdayIn(now, range.timezone);
  const todayHours = hoursFor(range, today);
  const last = lastBallFor(range, today);
  const window = windowAfter(range, today, toMinutes(settings.freeFrom));
  const isSaved = saved.includes(range.id);
  const open = isOpenNow(range, now);
  const order = [1, 2, 3, 4, 5, 6, 0];

  const answer = async (a: VerificationAnswer) => {
    setAnswered(a);
    setShowIssues(false);
    try { await submitVerification(range.id, a); } catch { /* best effort */ }
  };

  const directions = `https://www.google.com/maps/dir/?api=1&destination=${range.lat},${range.lng}`;

  return (
    <div className="shell">
      <div className="scroll">
        <div className="hero" style={{ position: 'relative', margin: '12px 12px 0', height: 200, borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(180deg, #DCEBFF 0%, #F0F8FF 60%, #E9E2D3 60%, #E2D8C4 100%)' }}>
          <Link to="/" className="icon-btn" aria-label="Back" style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(254,253,251,0.9)' }}><IconBack /></Link>
          <button className="icon-btn" aria-label={isSaved ? 'Remove from saved' : 'Save range'} aria-pressed={isSaved}
            onClick={() => setSaved(isSaved ? saved.filter((s) => s !== range.id) : [...saved, range.id])}
            style={{ position: 'absolute', top: 12, right: 12, background: isSaved ? 'var(--lime)' : 'rgba(254,253,251,0.9)' }}>
            <IconBookmark size={18} />
          </button>
          <div aria-hidden="true" style={{ position: 'absolute', left: 60, bottom: 50, width: 150, height: 34, borderRadius: '50%', background: '#9BC46B', boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.1)' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: 132, bottom: 66, width: 4, height: 92, borderRadius: 4, background: '#F4F3F0', boxShadow: '1px 0 0 rgba(0,0,0,0.15)' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: 136, bottom: 132, borderTop: '13px solid transparent', borderBottom: '13px solid transparent', borderLeft: '34px solid #F0703C' }} />
          <div aria-hidden="true" className="ball" style={{ position: 'absolute', right: 70, bottom: 32, width: 58, height: 58, backgroundColor: '#F4F3F0', background: 'radial-gradient(circle, rgba(27,26,24,0.12) 1.6px, transparent 2.2px) 0 0 / 9px 9px, radial-gradient(circle, rgba(27,26,24,0.12) 1.6px, transparent 2.2px) 4.5px 4.5px / 9px 9px, radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F4F3F0 55%, #D1CDC7 100%)', boxShadow: '0 10px 14px rgba(27,26,24,0.18)' }} />
          <span style={{ position: 'absolute', left: 12, bottom: 12, fontSize: 12, fontWeight: 600, padding: '6px 10px', borderRadius: 9999, background: open ? '#1B1A18' : '#FEFDFB', color: open ? '#FEFDFB' : '#1B1A18' }}>
            {open ? 'Open now' : 'Closed now'}
          </span>
        </div>

        <section className="pad" style={{ paddingTop: 18 }}>
          <h1 className="h-page" style={{ fontSize: 30, letterSpacing: -1.1 }}>{range.name}</h1>
          {range.address && <p className="small muted" style={{ margin: '6px 0 0' }}>{range.address}</p>}
        </section>

        <section className="panel blue" style={{ margin: '16px 20px 0', borderRadius: 18, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10 }}>
          <div>
            <div className="tiny" style={{ fontWeight: 500, color: 'var(--blue-ink)' }}>Last ball today</div>
            <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: -1.3, lineHeight: 1.05 }}>{last != null ? fmt(last) : '—'}</div>
          </div>
          <div>
            <div className="tiny" style={{ fontWeight: 500, color: 'var(--blue-ink)' }}>Closes</div>
            <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: -1.3, lineHeight: 1.05, color: 'var(--blue)' }}>{todayHours?.close != null ? fmt(todayHours.close) : '—'}</div>
          </div>
          <div className="small" style={{ gridColumn: '1 / -1' }}>
            {window == null ? 'Hours not published yet.' : window > 0 ? `${fmtDuration(window)} of hitting after you’re free at ${settings.freeFrom}.` : `Last ball is before ${settings.freeFrom} today.`}
          </div>
        </section>

        <section className="pad" style={{ paddingTop: 18 }}>
          <h2 className="h-section">What&rsquo;s there</h2>
          <div className="tiles">
            <div className="tile"><div className="k">Rental clubs</div><div className="v">{yesNo(range.facilities.rentalClubs)}{range.rentalPrice ? ` · ${range.rentalPrice}` : ''}</div></div>
            <div className="tile"><div className="k">Balls</div><div className="v">{range.ballPrice ?? 'Not listed'}</div></div>
            <div className="tile"><div className="k">Floodlit</div><div className="v">{yesNo(range.facilities.floodlit)}</div></div>
            <div className="tile"><div className="k">Covered bays</div><div className="v">{yesNo(range.facilities.coveredBays)}</div></div>
            <div className="tile"><div className="k">Ball tracking</div><div className="v">{yesNo(range.facilities.ballTracking)}</div></div>
            <div className="tile"><div className="k">Grass tees</div><div className="v">{yesNo(range.facilities.grassTees)}</div></div>
          </div>
        </section>

        <section className="pad" style={{ paddingTop: 18 }}>
          <h2 className="h-section">Hours this week</h2>
          <div className="card" style={{ padding: '6px 16px' }}>
            {order.map((d, i) => {
              const h = hoursFor(range, d);
              const isToday = d === today;
              const text = !h || h.open == null ? 'Closed / not listed' : `${fmt(h.open)} – ${fmt(h.close ?? h.open)}${h.lastBall != null && h.lastBall !== h.close ? ` · last ball ${fmt(h.lastBall)}` : ''}`;
              return (
                <div key={d} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '9px 0', fontSize: 14, borderBottom: i < 6 ? '1px solid var(--divider)' : 'none', fontWeight: isToday ? 600 : 400, color: isToday ? '#000' : 'var(--text-2)' }}>
                  <span>{DAYS[d]}{isToday ? ' · today' : ''}</span><span style={{ textAlign: 'right' }}>{text}</span>
                </div>
              );
            })}
          </div>
          {range.sourceUrl && (
            <p className="tiny muted" style={{ margin: '8px 0 0' }}>
              From the venue&rsquo;s <a href={range.sourceUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>website</a>. Call ahead if it matters.
            </p>
          )}
        </section>

        <section className="panel coral" style={{ margin: '18px 20px 20px', borderRadius: 18 }}>
          {answered ? (
            <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>Thanks &mdash; that keeps it fresh for the next golfer.</div>
          ) : showIssues ? (
            <>
              <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>What was off?</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8, marginTop: 12 }}>
                <button className="btn-outline" onClick={() => answer('closed')}>It was closed</button>
                <button className="btn-outline" onClick={() => answer('hours_wrong')}>Hours were wrong</button>
                <button className="btn-outline" onClick={() => answer('no_rentals')}>No rental clubs</button>
                <button className="btn-outline" onClick={() => answer('other')}>Something else</button>
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>Been here? Was it open, with rentals?</div>
              <div className="small muted" style={{ marginTop: 4 }}>{ago(range.lastVerifiedAt)}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="btn-ink" style={{ flex: 1 }} onClick={() => answer('correct')}>Yes, all correct</button>
                <button className="btn-outline" style={{ flex: 1 }} onClick={() => setShowIssues(true)}>Something&rsquo;s off</button>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="footer-bar" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
        <a className="btn-primary" href={directions} target="_blank" rel="noreferrer" style={{ flex: 1 }}><IconNav />Directions</a>
        {range.phone && <a className="btn-outline" href={`tel:${range.phone}`} style={{ height: 47, borderRadius: 16, padding: '0 18px' }}>Call</a>}
      </div>
    </div>
  );
}
