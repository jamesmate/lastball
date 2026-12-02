import type { DayHours, Minutes, Range } from './types';

export const toMinutes = (hhmm: string): Minutes => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

export const fmt = (mins: Minutes): string => {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

export const fmtDuration = (mins: Minutes): string => {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
};

/** Weekday (0–6) for a date in a given IANA time zone. */
export const weekdayIn = (date: Date, timeZone: string): number => {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(date);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name);
};

/** Minutes past midnight for a date in a given IANA time zone. */
export const minutesIn = (date: Date, timeZone: string): Minutes => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
};

export const hoursFor = (range: Range, weekday: number): DayHours | undefined =>
  range.hours.find((h) => h.weekday === weekday);

export const lastBallFor = (range: Range, weekday: number): Minutes | null => {
  const h = hoursFor(range, weekday);
  if (!h) return null;
  return h.lastBall ?? h.close;
};

/**
 * How many minutes of hitting you get if you're free from `freeFrom`
 * (venue-local minutes) on `weekday`. Null when hours are unknown.
 */
export const windowAfter = (range: Range, weekday: number, freeFrom: Minutes): Minutes | null => {
  const h = hoursFor(range, weekday);
  const last = lastBallFor(range, weekday);
  if (!h || last == null) return null;
  const start = Math.max(freeFrom, h.open ?? 0);
  return Math.max(0, last - start);
};

/** Minimum session worth driving for. */
export const MIN_SESSION = 45;

export const isOpenNow = (range: Range, now = new Date()): boolean => {
  const wd = weekdayIn(now, range.timezone);
  const t = minutesIn(now, range.timezone);
  const h = hoursFor(range, wd);
  if (!h || h.open == null || h.close == null) return false;
  return t >= h.open && t < h.close;
};
