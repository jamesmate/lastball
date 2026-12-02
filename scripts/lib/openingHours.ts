/**
 * Minimal parser for the common subset of OSM `opening_hours`:
 *   "Mo-Fr 06:00-22:00; Sa,Su 07:00-23:00", "24/7", "Mo-Su 06:00-01:00", "Fr off".
 * Anything it can't read returns null so the extractor fills it in instead.
 */
export interface ParsedDay { weekday: number; open_min: number | null; close_min: number | null }

const DAY_CODES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const ORDER = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const toMin = (t: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};

function expandDays(spec: string): string[] | null {
  const out: string[] = [];
  for (const part of spec.split(',')) {
    const p = part.trim();
    const range = /^([A-Z][a-z])-([A-Z][a-z])$/.exec(p);
    if (range) {
      const a = ORDER.indexOf(range[1]);
      const b = ORDER.indexOf(range[2]);
      if (a < 0 || b < 0) return null;
      for (let i = a; ; i = (i + 1) % 7) { out.push(ORDER[i]); if (i === b) break; }
    } else if (ORDER.includes(p)) {
      out.push(p);
    } else {
      return null;
    }
  }
  return out;
}

export function parseOpeningHours(raw: string | undefined | null): ParsedDay[] | null {
  if (!raw) return null;
  const s = raw.trim();
  if (s === '24/7') return DAY_CODES.map((_, weekday) => ({ weekday, open_min: 0, close_min: 1440 }));

  const days = new Map<number, ParsedDay>();
  for (const rule of s.split(';').map((r) => r.trim()).filter(Boolean)) {
    const m = /^([A-Za-z,\- ]+?)\s+(off|closed|\d{1,2}:\d{2}-\d{1,2}:\d{2})$/.exec(rule);
    const daysPart = m ? m[1] : 'Mo-Su';
    const timePart = m ? m[2] : rule;
    const list = expandDays(daysPart.replace(/\s+/g, ''));
    if (!list) return null;
    let open: number | null = null;
    let close: number | null = null;
    if (!/^(off|closed)$/.test(timePart)) {
      const [a, b] = timePart.split('-');
      open = toMin(a);
      close = toMin(b);
      if (open == null || close == null) return null;
      if (close <= open) close += 1440; // past midnight
    }
    for (const d of list) {
      const weekday = DAY_CODES.indexOf(d);
      days.set(weekday, { weekday, open_min: open, close_min: close });
    }
  }
  return days.size ? [...days.values()].sort((a, b) => a.weekday - b.weekday) : null;
}
