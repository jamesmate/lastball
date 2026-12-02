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

import { hoursTrust, trustExplainer } from './trust';

describe('data trust', () => {
  const byId = (id: string) => demoRanges.find((r) => r.id === id)!;
  it('grades each kind of source', () => {
    expect(hoursTrust(byId('demo-marina'))).toBe('confirmed');   // golfer confirmed 3 days ago
    expect(hoursTrust(byId('demo-creek'))).toBe('website');      // fresh website read, high confidence
    expect(hoursTrust(byId('demo-alquoz'))).toBe('check');       // OpenStreetMap only
    expect(hoursTrust(byId('demo-ranches'))).toBe('check');      // golfer reported wrong hours
    expect(hoursTrust(byId('demo-desert'))).toBe('unknown');     // no hours
  });
  it('a reported issue outranks an old confirmation', () => {
    const r = { ...byId('demo-marina'), recentIssueCount: 1, recentIssue: 'closed' as const };
    expect(hoursTrust(r)).toBe('check');
    expect(trustExplainer(r)).toMatch(/found it closed/);
  });
  it('unknown-hours ranges are never shown as open late', () => {
    const wed = new Date('2026-12-02T10:00:00Z');
    const late = rankRanges(demoRanges, demoOrigin, '17:30', new Set(['late']), wed);
    expect(late.map((r) => r.range.id)).not.toContain('demo-desert');
  });
});

import { normalizeExtracted, normTime } from '../../scripts/lib/normalize';

describe('extractor output cleanup', () => {
  it('reads the time formats local models produce', () => {
    expect(normTime('6:00 AM')).toBe('06:00');
    expect(normTime('10.30pm')).toBe('22:30');
    expect(normTime('22:00')).toBe('22:00');
    expect(normTime('12am')).toBe('00:00');
    expect(normTime('midnight')).toBe('00:00');
    expect(normTime('sunset')).toBeNull();
  });
  it('coerces loose types and drops half-filled days', () => {
    const x = normalizeExtracted({
      has_practice_range: 'yes',
      hours: [
        { weekday: 'Monday', open: '6am', close: '10:30 pm', last_ball: '10pm', closed: false },
        { weekday: 2, open: '06:00', close: null },          // incomplete → dropped
        { weekday: 'fri', closed: true },
        { weekday: 9, open: '06:00', close: '22:00' }         // invalid day → dropped
      ],
      rental_clubs: 'no',
      ball_price: 'N/A',
      email: 'not an email',
      confidence: '0.8'
    })!;
    expect(x.has_practice_range).toBe(true);
    expect(x.hours).toEqual([
      { weekday: 1, open: '06:00', close: '22:30', last_ball: '22:00', closed: false },
      { weekday: 5, open: null, close: null, last_ball: null, closed: true }
    ]);
    expect(x.rental_clubs).toBe(false);
    expect(x.ball_price).toBeNull();
    expect(x.email).toBeNull();
    expect(x.confidence).toBe(0.8);
  });
});

import { linksOn, relevantPassages, scoreLink } from '../../scripts/lib/crawl';

describe('finding range hours on a club website', () => {
  it('follows range and facility links before others, skips junk', () => {
    expect(scoreLink('/creek/academy/facilities/', 'Facilities')).toBeGreaterThan(0);
    expect(scoreLink('/egc/golf/courses-and-academy/trackman-range/', 'Trackman Range')).toBeGreaterThan(scoreLink('/egc/academy/', 'Academy'));
    expect(scoreLink('/careers/', 'Careers')).toBe(0);
    expect(scoreLink('/menu.pdf', 'Driving range prices')).toBe(0);
    const html = `<a href="/weddings/">Weddings</a><a href="/academy/facilities/">Practice Facilities</a>
      <a href="https://other.com/range">Range</a><a href="/academy/">Academy</a>`;
    const links = linksOn(html, 'https://www.club.example/', 'https://www.club.example/');
    expect(links.map((l) => l.url)).toEqual(['https://www.club.example/academy/facilities/', 'https://www.club.example/academy/']);
  });
  it('keeps the range passage and drops the restaurant one', () => {
    const page = {
      url: 'https://club.example/academy/facilities/',
      text: [
        'Welcome to the club', 'Restaurant', 'Lunch served 12:00 – 15:00 daily', 'Book a table',
        ...Array(12).fill('Lorem ipsum about the clubhouse'),
        'The 36-bay driving range includes high quality range balls.',
        'Opening Hours', '6.30am – 10.00pm daily (last bucket 9.30pm)', 'Prices', 'AED 40 per bucket'
      ].join('\n')
    };
    const out = relevantPassages([page], 2000);
    expect(out).toContain('last bucket 9.30pm');
    expect(out.indexOf('driving range')).toBeLessThan(out.indexOf('Lunch') === -1 ? Infinity : out.indexOf('Lunch'));
  });
});

import { isBlockPage, robotsAllows } from '../../scripts/lib/crawl';

describe('polite crawling', () => {
  it('recognises bot-protection pages served as normal pages', () => {
    expect(isBlockPage('Radware Captcha Page\nWe apologize for the inconvenience...\n...but your activity and behavior on this site made us think that you are a bot.')).toBe(true);
    expect(isBlockPage('Attention Required! | Cloudflare')).toBe(true);
    expect(isBlockPage('Driving range open 6am-10pm daily')).toBe(false);
  });
  it('honours robots.txt for all crawlers', () => {
    const robots = 'User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /members/\nAllow: /members/rates/';
    expect(robotsAllows(robots, '/academy/facilities/')).toBe(true);
    expect(robotsAllows(robots, '/members/login')).toBe(false);
    expect(robotsAllows(robots, '/members/rates/range')).toBe(true);
  });
  it('does not mistake old news dates or "celebrates" for hours and prices', () => {
    const text = '18 Apr 2014\nAl Badia Golf Club celebrates the arrival of their new golf carts\n4 Apr 2014\nResults of the 2014 Club Championships';
    expect(relevantPassages([{ url: 'x', text }], 2000)).toBe('');
  });
});
