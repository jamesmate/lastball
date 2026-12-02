import { useEffect, useState } from 'react';
import type { Range } from '../lib/types';
import { rangeById } from '../lib/api';
import { rankRanges } from '../lib/results';
import { useSaved, useSettings } from '../lib/store';
import { useOrigin } from '../lib/useOrigin';
import { RangeCard } from '../components/RangeCard';
import { TabBar } from '../components/TabBar';

export default function Saved() {
  const [saved] = useSaved();
  const [settings] = useSettings();
  const origin = useOrigin(settings);
  const [ranges, setRanges] = useState<Range[]>([]);

  useEffect(() => {
    Promise.all(saved.map((id) => rangeById(id).catch(() => null)))
      .then((rs) => setRanges(rs.filter((r): r is Range => !!r)));
  }, [saved.join(',')]);

  const results = origin.place ? rankRanges(ranges, origin.place, settings.freeFrom, new Set()) : [];

  return (
    <div className="shell">
      <div className="scroll">
        <section className="pad" style={{ paddingTop: 24 }}>
          <h1 className="h-page">Saved <span className="accent-blue">ranges</span></h1>
        </section>
        <main className="list" style={{ paddingTop: 16 }}>
          {results.map((r) => <RangeCard key={r.range.id} r={r} />)}
          {saved.length === 0 && <div className="empty">Tap the bookmark on any range to keep it here.</div>}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
