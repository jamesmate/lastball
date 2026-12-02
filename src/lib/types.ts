/** Minutes after local midnight, e.g. 22:30 → 1350. Values above 1440 mean "past midnight". */
export type Minutes = number;

export interface DayHours {
  /** 0 = Sunday … 6 = Saturday, in the venue's local time zone. */
  weekday: number;
  open: Minutes | null;
  close: Minutes | null;
  /** Last ball sale / last bucket. Falls back to `close` when unknown. */
  lastBall: Minutes | null;
}

export interface Facilities {
  rentalClubs: boolean | null;
  floodlit: boolean | null;
  coveredBays: boolean | null;
  ballTracking: boolean | null;
  grassTees: boolean | null;
}

export interface Range {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  website: string | null;
  phone: string | null;
  timezone: string;
  facilities: Facilities;
  /** Free text as published by the venue, e.g. "AED 45 / 50 balls". */
  ballPrice: string | null;
  rentalPrice: string | null;
  hours: DayHours[];
  lastVerifiedAt: string | null;
  sourceUrl: string | null;
}

export interface Place {
  label: string;
  lat: number;
  lng: number;
}

export interface Trip {
  id: string;
  city: string;
  start: string; // ISO date
  end: string;
  base: Place;
}

export type FilterId = 'late' | 'rent' | 'lit' | 'cov' | 'trk';
