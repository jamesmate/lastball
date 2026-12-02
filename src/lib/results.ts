import type { FilterId, Range } from './types';
import { estDriveMins, km, type LatLng } from './geo';
import { MIN_SESSION, lastBallFor, toMinutes, weekdayIn, windowAfter } from './time';

export interface Result {
  range: Range;
  km: number;
  driveMins: number;
  lastBall: number | null;
  /** Minutes of hitting after you arrive. */
  window: number | null;
  hoursKnown: boolean;
}

const facilityFor: Record<Exclude<FilterId, 'late'>, keyof Range['facilities']> = {
  rent: 'rentalClubs',
  lit: 'floodlit',
  cov: 'coveredBays',
  trk: 'ballTracking'
};

/**
 * Rank ranges for "I'm free from X, starting at origin".
 * The session window counts from when you'd arrive (free time + drive).
 */
export function rankRanges(
  ranges: Range[],
  origin: LatLng,
  freeFrom: string,
  filters: Set<FilterId>,
  now = new Date()
): Result[] {
  const free = toMinutes(freeFrom);
  return ranges
    .map<Result>((range) => {
      const wd = weekdayIn(now, range.timezone);
      const driveMins = estDriveMins(origin, range);
      const arrive = free + driveMins;
      const lastBall = lastBallFor(range, wd);
      const window = windowAfter(range, wd, arrive);
      return { range, km: km(origin, range), driveMins, lastBall, window, hoursKnown: lastBall != null };
    })
    .filter((r) => {
      if (filters.has('late') && !(r.window != null && r.window >= MIN_SESSION)) return false;
      for (const f of filters) {
        if (f === 'late') continue;
        if (r.range.facilities[facilityFor[f]] !== true) return false;
      }
      return true;
    })
    .sort((a, b) => (b.window ?? -1) - (a.window ?? -1) || a.driveMins - b.driveMins);
}

export const facilityTags = (r: Range): string[] => {
  const f = r.facilities;
  const tags: string[] = [];
  if (f.rentalClubs) tags.push('Rental clubs');
  if (f.floodlit) tags.push('Floodlit');
  if (f.coveredBays) tags.push('Covered bays');
  if (f.ballTracking) tags.push('Ball tracking');
  if (f.grassTees) tags.push('Grass tees');
  return tags;
};
