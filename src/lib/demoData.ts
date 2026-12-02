import type { DayHours, Range } from './types';
import { toMinutes } from './time';

/**
 * DEMO DATA — fictional venues placed around Dubai so the app runs with no
 * backend. Names, hours and prices are invented. Real data comes from
 * Supabase once the pipeline in /scripts has run.
 */
const week = (open: string, lastBall: string, close: string, overrides: Partial<Record<number, [string, string, string] | null>> = {}): DayHours[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const o = overrides[weekday];
    if (o === null) return { weekday, open: null, close: null, lastBall: null };
    const [a, b, c] = o ?? [open, lastBall, close];
    return { weekday, open: toMinutes(a), lastBall: toMinutes(b), close: toMinutes(c) };
  });

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const base = {
  address: null, website: null, phone: null, email: null, timezone: 'Asia/Dubai',
  lastVerifiedAt: null, sourceUrl: null, hoursSource: 'website' as const,
  extractedAt: daysAgo(12), confidence: 0.9, recentIssueCount: 0, recentIssue: null
};
// Contact details use reserved example domains and a fake number range.
const contact = (slug: string, street: string) => ({
  address: `${street}, Dubai`,
  website: `https://${slug}.example.com`,
  phone: '+971 4 000 0000',
  email: `range@${slug}.example.com`,
  sourceUrl: `https://${slug}.example.com/driving-range`
});

export const demoRanges: Range[] = [
  {
    ...base, ...contact('marina-range', 'Marina Walk'), lastVerifiedAt: daysAgo(3), id: 'demo-marina', name: 'Marina Floodlit Range', lat: 25.0805, lng: 55.1403,
    facilities: { rentalClubs: true, floodlit: true, coveredBays: false, ballTracking: true, grassTees: true },
    ballPrice: 'AED 45 / 50 balls', rentalPrice: 'AED 25',
    hours: week('06:00', '22:30', '23:00', { 5: ['06:00', '23:00', '23:30'], 6: ['06:00', '23:00', '23:30'] })
  },
  {
    ...base, ...contact('creekside', 'Creek Road'), id: 'demo-creek', name: 'Creekside Practice Ground', lat: 25.2418, lng: 55.3321,
    facilities: { rentalClubs: true, floodlit: true, coveredBays: true, ballTracking: false, grassTees: true },
    ballPrice: 'AED 30 / 40 balls', rentalPrice: 'AED 20',
    hours: week('07:00', '21:00', '21:30')
  },
  {
    ...base, hoursSource: 'osm', extractedAt: null, confidence: null, phone: '+971 4 000 0001', id: 'demo-alquoz', name: 'Al Quoz Driving Deck', lat: 25.1402, lng: 55.2288,
    facilities: { rentalClubs: false, floodlit: true, coveredBays: true, ballTracking: true, grassTees: false },
    ballPrice: 'AED 35 / 60 balls', rentalPrice: null,
    hours: week('09:00', '20:00', '20:30', { 5: null })
  },
  {
    ...base, ...contact('ranches-bays', 'Ranches Drive'), confidence: 0.65, recentIssueCount: 1, recentIssue: 'hours_wrong', id: 'demo-ranches', name: 'Ranches Golf Bays', lat: 25.0560, lng: 55.2700,
    facilities: { rentalClubs: true, floodlit: true, coveredBays: true, ballTracking: false, grassTees: true },
    ballPrice: 'AED 40 / 50 balls', rentalPrice: 'AED 30',
    hours: week('06:30', '21:30', '22:00')
  },
  {
    ...base, hoursSource: null, extractedAt: daysAgo(40), confidence: null, website: 'https://desert-links.example.com', id: 'demo-desert', name: 'Desert Links Academy', lat: 25.0650, lng: 55.2050,
    facilities: { rentalClubs: null, floodlit: true, coveredBays: true, ballTracking: true, grassTees: false },
    ballPrice: 'AED 55 / 60 balls', rentalPrice: null,
    hours: []
  }
];

/** Where the demo pretends you are when location is unavailable (Business Bay). */
export const demoOrigin = { label: 'Business Bay (demo)', lat: 25.1865, lng: 55.2720 };
