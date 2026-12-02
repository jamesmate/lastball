import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Range } from '../lib/types';
import { rangesNear } from '../lib/api';
import { detourMins, estDriveMins, progressAlong } from '../lib/geo';
import { fmt, lastBallFor, weekdayIn } from '../lib/time';
import { useSettings } from '../lib/store';
import { PlaceField } from '../components/PlaceField';
import { IconBack, IconBriefcase, IconHome } from '../components/Icons';

type Mode = 'work' | 'way' | 'home';
const MAX_DETOUR = 10;

export default function Places() {
  const [settings, setSettings] = useSettings();
  const { work, home } = settings;
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('way');
  const [ranges, setRanges] = useState<Range[]>([]);

  const modes = ([
    { id: 'work', label: 'Near work', show: !!work },
    { id: 'way', label: 'On the way', show: !!work && !!home },
    { id: 'home', label: 'Near home', show: !!home }
  ] as const).filter((m) => m.show);
  const active: Mode | null = modes.some((m) => m.id === mode) ? mode : modes[0]?.id ?? null;

  useEffect(() => {
    const points = [work, home].filter(Boolean) as { lat: number; lng: number }[];
    if (!points.length) { setRanges([]); return; }
    let cancelled = false;
    Promise.all(points.map((p) => rangesNear(p, Math.max(settings.radiusKm, 20))))
      .then((lists) => {
        if (cancelled) return;
        const byId = new Map<string, Range>();
        lists.flat().forEach((r) => byId.set(r.id, r));
        setRanges([...byId.values()]);
      })
      .catch(() => !cancelled && setRanges([]));
    return () => { cancelled = true; };
  }, [work?.lat, work?.lng, home?.lat, home?.lng, settings.radiusKm]);

  const rows = useMemo(() => {
    if (!active) return [];
    const now = new Date();
    const enriched = ranges.map((r) => ({
      r,
      w: work ? estDriveMins(work, r) : null,
      h: home ? estDriveMins(r, home) : null,
      detour: work && home ? Math.max(0, detourMins(work, r, home)) : null,
      pos: work && home ? progressAlong(work, r, home) : 0,
      last: lastBallFor(r, weekdayIn(now, r.timezone))
    }));
    if (active === 'work') return enriched.sort((a, b) => (a.w ?? 0) - (b.w ?? 0));
    if (active === 'home') return enriched.sort((a, b) => (a.h ?? 0) - (b.h ?? 0));
    return enriched.filter((x) => (x.detour ?? 99) <= MAX_DETOUR).sort((a, b) => (a.detour ?? 0) - (b.detour ?? 0));
  }, [ranges, active, work, home]);

  const titleTail = work && home ? 'home and work' : work ? 'work' : home ? 'home' : 'you';
  const direct = work && home ? estDriveMins(work, home) : null;

  const hint = active === 'work'
    ? 'Closest to work, for a session straight after you finish.'
    : active === 'home'
      ? 'Closest to home, for after you’ve been back.'
      : `Ranges that add ${MAX_DETOUR} minutes or less to your drive home.`;

  const badge = (x: (typeof rows)[number]) =>
    active === 'work' ? `${x.w} min from work`
      : active === 'home' ? `${x.h} min from home`
        : (x.detour ?? 0) <= 1 ? 'Right on your route' : `+${x.detour} min to your drive home`;

  const legs = (x: (typeof rows)[number]) =>
    [x.w != null && `${x.w} min from work`, x.h != null && `${x.h} min to home`].filter(Boolean).join(' · ');

  const save = () => {
    const origin = settings.origin === 'work' && !work ? 'here' : settings.origin === 'home' && !home ? 'here' : settings.origin;
    setSettings({ ...settings, origin });
    navigate('/');
  };

  return (
    <div className="shell">
      <div className="scroll" style={{ paddingBottom: 16 }}>
        <header className="topbar" style={{ paddingTop: 16 }}>
          <Link to="/" className="icon-btn" aria-label="Back to nearby"><IconBack /></Link>
          <span className="eyebrow" style={{ background: 'var(--blue)' }}>My places</span>
        </header>

        <section className="pad" style={{ paddingTop: 16 }}>
          <h1 className="h-page">Ranges that suit <span className="accent-blue">{titleTail}</span></h1>
        </section>

        <section className="field-card" style={{ margin: '16px 20px 0' }}>
          <PlaceField label="Work" placeholder="Add work (optional)" value={work} near={home ?? undefined}
            glyph={<IconBriefcase />} glyphStyle={{ background: 'var(--ink-deep)', color: 'var(--bg)' }}
            onChange={(p) => setSettings({ ...settings, work: p })} />
          <PlaceField label="Home" placeholder="Add home (optional)" value={home} near={work ?? undefined}
            glyph={<IconHome />} glyphStyle={{ background: 'var(--surface)', color: 'var(--ink-deep)' }}
            onChange={(p) => setSettings({ ...settings, home: p })} />
        </section>

        {!active && (
          <section className="empty" style={{ margin: '14px 20px 0' }}>
            Add work, home, or both. Leave them blank and Nearby just uses where you are.
          </section>
        )}

        {active && (
          <>
            <section className="pad" style={{ paddingTop: 14 }}>
              {modes.length > 1 && (
                <div className="seg" role="group" aria-label="Where to look" style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0,1fr))` }}>
                  {modes.map((m) => <button key={m.id} aria-pressed={m.id === active} onClick={() => setMode(m.id)}>{m.label}</button>)}
                </div>
              )}
              <p className="small muted" style={{ margin: '10px 2px 0', lineHeight: 1.45 }}>{hint}</p>
            </section>

            {active === 'way' && (
              <section className="panel blue" aria-label="Route from work to home" style={{ margin: '14px 20px 0', paddingBottom: 14 }}>
                <div style={{ position: 'relative', height: 40 }}>
                  <div style={{ position: 'absolute', left: 14, right: 14, top: 19, height: 2, background: '#9DB4E8' }} />
                  <div style={{ position: 'absolute', left: 0, top: 6, width: 28, height: 28, borderRadius: 9999, background: 'var(--ink-deep)' }} />
                  <div style={{ position: 'absolute', right: 0, top: 6, width: 28, height: 28, borderRadius: 9999, background: 'var(--bg)', boxShadow: 'inset 0 0 0 2px var(--ink-deep)' }} />
                  {rows.map((x) => (
                    <div key={x.r.id} title={x.r.name} style={{ position: 'absolute', top: 13, width: 14, height: 14, borderRadius: 9999, background: 'var(--blue)', boxShadow: '0 0 0 3px var(--blue-panel)', left: `calc(14px + (100% - 42px) * ${x.pos.toFixed(2)})` }} />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, fontWeight: 500, color: 'var(--blue-ink)' }}>
                  <span>Work</span><span>~{direct} min direct</span><span>Home</span>
                </div>
              </section>
            )}

            <section className="list" style={{ paddingTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3 }}>{rows.length} {rows.length === 1 ? 'range' : 'ranges'}</span>
                <span className="small muted">{active === 'way' ? 'Smallest detour first' : 'Closest first'}</span>
              </div>
              {rows.map((x) => (
                <Link key={x.r.id} className="card" to={`/range/${encodeURIComponent(x.r.id)}`} style={{ padding: '14px 16px' }}>
                  <div className="card-row">
                    <div style={{ minWidth: 0 }}>
                      <div className="card-name">{x.r.name}</div>
                      <div className="small muted" style={{ marginTop: 2 }}>{legs(x)}</div>
                    </div>
                    <div className="lastball">
                      <div className="k">Last ball</div>
                      <div className="v" style={{ fontSize: 22 }}>{x.last != null ? fmt(x.last) : '—'}</div>
                    </div>
                  </div>
                  <span className="tag blue" style={{ display: 'inline-block', marginTop: 10 }}>{badge(x)}</span>
                </Link>
              ))}
              {rows.length === 0 && <div className="empty">No ranges found here yet. Try a wider distance on Nearby.</div>}
              <p className="tiny muted" style={{ margin: 0 }}>Drive times are estimates from distance until routing is connected.</p>
            </section>
          </>
        )}
      </div>

      <div className="footer-bar" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
        <button className="btn-primary" onClick={save}>Save places</button>
      </div>
    </div>
  );
}
