import { Link } from 'react-router-dom';
import type { Result } from '../lib/results';
import { facilityTags } from '../lib/results';
import { fmt, fmtDuration } from '../lib/time';
import { trustBadge } from '../lib/trust';

export function RangeCard({ r }: { r: Result }) {
  const tags = facilityTags(r.range).slice(0, 3);
  const trust = trustBadge(r.range);
  return (
    <Link className="card" to={`/range/${encodeURIComponent(r.range.id)}`}>
      <div className="card-row">
        <div style={{ minWidth: 0 }}>
          <div className="card-name">{r.range.name}</div>
          <div className="small muted" style={{ marginTop: 2 }}>
            {r.km.toFixed(1)} km · ~{r.driveMins} min drive
          </div>
          <div className={`trust trust--${trust.tone}`} style={{ marginTop: 6 }}>{trust.text}</div>
        </div>
        <div className="lastball">
          <div className="k">Last ball</div>
          <div className="v">{r.lastBall != null ? fmt(r.lastBall) : '—'}</div>
        </div>
      </div>
      {tags.length > 0 && (
        <div className="tags">{tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
      )}
      <div className="card-foot">
        <span className="muted">{r.range.ballPrice ?? 'Price not listed'}</span>
        <span style={{ fontWeight: 600, color: r.hoursKnown ? 'var(--blue)' : 'var(--text-2)' }}>
          {!r.hoursKnown ? 'Call to check' : r.window && r.window > 0 ? `${fmtDuration(r.window)} once you arrive` : 'Closed by then'}
        </span>
      </div>
    </Link>
  );
}
