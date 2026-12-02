import { describe, expect, it } from 'vitest';
import { parseOpeningHours } from '../../scripts/lib/openingHours';
import { fmt, toMinutes, windowAfter, weekdayIn, minutesIn } from './time';
import { detourMins, estDriveMins } from './geo';
import { rankRanges } from './results';
import { demoRanges, demoOrigin } from './demoData';

describe('opening_hours parser', () => {
  it('reads day ranges and lists', () => {
    const h = parseOpeningHours('Mo-Fr 06:00-22:00; Sa,Su 07:00-23:00')!;
    expect(h).toHaveLength(7);
    expect(h.find((d) => d.weekday === 1)).toEqual({ weekday: 1, open_min: 360, close_min: 1320 });
    expect(h.find((d) => d.weekday === 0)).toEqual({ weekday: 0, open_min: 420, close_min: 1380 });
  });
  it('handles past midnight, off days and 24/7', () => {
    const h = parseOpeningHours('Mo-Su 06:00-01:00; Fr off')!;
    expect(h.find((d) => d.weekday === 2)!.close_min).toBe(1500);
    expect(h.find((d) => d.weekday === 5)!.open_min).toBeNull();
    expect(parseOpeningHours('24/7')!.every((d) => d.close_min === 1440)).toBe(true);
  });
  it('gives up on formats it does not understand', () => {
    expect(parseOpeningHours('sunrise-sunset')).toBeNull();
    expect(parseOpeningHours('PH off; Mo-Fr 08:00-12:00,14:00-18:00')).toBeNull();
  });
});

describe('time helpers', () => {
  it('formats and parses', () => {
    expect(toMinutes('17:30')).toBe(1050);
    expect(fmt(1500)).toBe('01:00');
  });
  it('reads weekday and minutes in the venue time zone', () => {
    const d = new Date('2026-12-02T13:30:00Z'); // Wed 17:30 in Dubai
    expect(weekdayIn(d, 'Asia/Dubai')).toBe(3);
    expect(minutesIn(d, 'Asia/Dubai')).toBe(1050);
  });
  it('computes the session window from arrival to last ball', () => {
    const marina = demoRanges.find((r) => r.id === 'demo-marina')!;
    expect(windowAfter(marina, 3, toMinutes('18:00'))).toBe(270); // 18:00 → 22:30
    expect(windowAfter(marina, 3, toMinutes('23:00'))).toBe(0);
  });
});

describe('geo + ranking', () => {
  it('detour is near zero for a point on the way', () => {
    const a = { lat: 25.0, lng: 55.0 };
    const b = { lat: 25.2, lng: 55.0 };
    expect(detourMins(a, { lat: 25.1, lng: 55.0 }, b)).toBeLessThanOrEqual(1);
    expect(estDriveMins(a, b)).toBeGreaterThan(20);
  });
  it('open-late filter drops ranges that close before you can get there', () => {
    const wed = new Date('2026-12-02T10:00:00Z');
    const late = rankRanges(demoRanges, demoOrigin, '20:00', new Set(['late']), wed);
    expect(late.every((r) => (r.window ?? 0) >= 45)).toBe(true);
    expect(late.map((r) => r.range.id)).not.toContain('demo-alquoz'); // last ball 20:00
    const rentals = rankRanges(demoRanges, demoOrigin, '17:30', new Set(['rent']), wed);
    expect(rentals.every((r) => r.range.facilities.rentalClubs === true)).toBe(true);
  });
});
