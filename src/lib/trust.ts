import type { Range } from './types';

/**
 * How much to trust a range's hours, in one place so every screen says the same thing.
 *
 *  confirmed  a golfer said "all correct" in the last 60 days
 *  website    read from the venue's own site recently, with good confidence
 *  check      we have hours, but they're old, low-confidence, from OSM, or disputed
 *  unknown    no hours on file
 */
export type Trust = 'confirmed' | 'website' | 'check' | 'unknown';

const DAY = 86_400_000;
const daysSince = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : null);

export function hoursTrust(r: Range): Trust {
  if (!r.hours.length || !r.hoursSource) return 'unknown';
  if (r.recentIssueCount > 0) return 'check';
  const verified = daysSince(r.lastVerifiedAt);
  if (verified != null && verified <= 60) return 'confirmed';
  const read = daysSince(r.extractedAt);
  if (r.hoursSource === 'website' && read != null && read <= 90 && (r.confidence ?? 0) >= 0.75) return 'website';
  return 'check';
}

const ago = (d: number) => (d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`);

const ISSUE: Record<NonNullable<Range['recentIssue']>, string> = {
  closed: 'A golfer recently found it closed',
  hours_wrong: 'A golfer recently said the hours were wrong',
  no_rentals: 'A golfer recently found no rental clubs',
  other: 'A golfer recently reported a problem'
};

/** Short label for cards. */
export function trustBadge(r: Range): { text: string; tone: 'ok' | 'neutral' | 'warn' } {
  switch (hoursTrust(r)) {
    case 'confirmed': return { text: 'Confirmed', tone: 'ok' };
    case 'website': return { text: 'From venue site', tone: 'neutral' };
    case 'check': return { text: r.recentIssueCount ? 'Reported issue' : 'Check hours', tone: 'warn' };
    default: return { text: 'Hours unknown', tone: 'warn' };
  }
}

/** One or two sentences for the detail page. */
export function trustExplainer(r: Range): string {
  const t = hoursTrust(r);
  const verified = daysSince(r.lastVerifiedAt);
  const read = daysSince(r.extractedAt);
  if (r.recentIssueCount > 0 && r.recentIssue) return `${ISSUE[r.recentIssue]}. Call before you go.`;
  if (t === 'confirmed') return `Confirmed by a golfer ${ago(verified!)}.`;
  if (t === 'website') return `From the venue’s website, read ${ago(read!)}. Not yet confirmed by a golfer.`;
  if (t === 'unknown') return 'The venue doesn’t publish its range hours. Call before you go.';
  if (r.hoursSource === 'osm') return 'From OpenStreetMap, which can be out of date. Call to check.';
  if (read != null && read > 90) return `From the venue’s website, but last read ${ago(read)}. Call to check.`;
  return 'The website wasn’t clear about these hours. Call to check.';
}
