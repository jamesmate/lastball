/**
 * Cleans whatever a model returned into the shape the pipeline saves.
 * Local models in particular drift: "6:00 AM" instead of "06:00", weekday
 * names instead of numbers, strings for booleans. Anything that can't be
 * read safely becomes null rather than a guess.
 */
export interface Extracted {
  has_practice_range: boolean | null;
  hours: { weekday: number; open: string | null; close: string | null; last_ball: string | null; closed: boolean }[];
  ball_price: string | null; rental_clubs: boolean | null; rental_price: string | null;
  floodlit: boolean | null; covered_bays: boolean | null; ball_tracking: boolean | null; grass_tees: boolean | null;
  phone: string | null; email: string | null; address: string | null;
  confidence: number;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function normTime(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase().replace(/\./g, ':');
  if (s === 'midnight') return '00:00';
  if (s === 'noon' || s === 'midday') return '12:00';
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? '0');
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  if (h > 24 || min > 59) return null;
  if (h === 24) h = 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function normDay(v: unknown): number | null {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6) return v;
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 0 && n <= 6) return n;
    const i = DAYS.indexOf(v.trim().toLowerCase().slice(0, 3));
    return i >= 0 ? i : null;
  }
  return null;
}

function normBool(v: unknown): boolean | null {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (['true', 'yes', 'y'].includes(s)) return true;
    if (['false', 'no', 'n'].includes(s)) return false;
  }
  return null;
}

function normStr(v: unknown, max = 200): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || /^(null|none|n\/a|unknown|not stated)$/i.test(s)) return null;
  return s.slice(0, max);
}

export function normalizeExtracted(raw: unknown): Extracted | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const hoursIn = Array.isArray(r.hours) ? r.hours : [];
  const byDay = new Map<number, Extracted['hours'][number]>();
  for (const h of hoursIn) {
    if (!h || typeof h !== 'object') continue;
    const o = h as Record<string, unknown>;
    const weekday = normDay(o.weekday ?? o.day);
    if (weekday == null) continue;
    const closed = normBool(o.closed) === true;
    const open = closed ? null : normTime(o.open);
    const close = closed ? null : normTime(o.close);
    if (!closed && (!open || !close)) continue; // half a time range is worse than none
    byDay.set(weekday, { weekday, open, close, last_ball: closed ? null : normTime(o.last_ball), closed });
  }
  const conf = typeof r.confidence === 'number' ? r.confidence : Number(r.confidence);
  const email = normStr(r.email);
  return {
    has_practice_range: normBool(r.has_practice_range),
    hours: [...byDay.values()].sort((a, b) => a.weekday - b.weekday),
    ball_price: normStr(r.ball_price),
    rental_clubs: normBool(r.rental_clubs),
    rental_price: normStr(r.rental_price),
    floodlit: normBool(r.floodlit),
    covered_bays: normBool(r.covered_bays),
    ball_tracking: normBool(r.ball_tracking),
    grass_tees: normBool(r.grass_tees),
    phone: normStr(r.phone, 40),
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
    address: normStr(r.address),
    confidence: Number.isFinite(conf) ? Math.min(1, Math.max(0, conf)) : 0
  };
}
