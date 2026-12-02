import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DayHours, Range } from './types';
import { demoRanges } from './demoData';
import { km, type LatLng } from './geo';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const usingDemoData = !supabase;

interface RangeRow {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  website: string | null;
  phone: string | null;
  email?: string | null;
  timezone: string;
  rental_clubs: boolean | null;
  floodlit: boolean | null;
  covered_bays: boolean | null;
  ball_tracking: boolean | null;
  grass_tees: boolean | null;
  ball_price: string | null;
  rental_price: string | null;
  last_verified_at: string | null;
  source_url: string | null;
  hours_source?: Range['hoursSource'];
  extracted_at?: string | null;
  extraction_confidence?: number | null;
  recent_issue_count?: number | null;
  recent_issue?: Range['recentIssue'];
  hours: { weekday: number; open_min: number | null; close_min: number | null; last_ball_min: number | null }[] | null;
}

const fromRow = (r: RangeRow): Range => ({
  id: r.id,
  name: r.name,
  lat: r.lat,
  lng: r.lng,
  address: r.address,
  website: r.website,
  phone: r.phone,
  email: r.email ?? null,
  timezone: r.timezone,
  facilities: {
    rentalClubs: r.rental_clubs,
    floodlit: r.floodlit,
    coveredBays: r.covered_bays,
    ballTracking: r.ball_tracking,
    grassTees: r.grass_tees
  },
  ballPrice: r.ball_price,
  rentalPrice: r.rental_price,
  lastVerifiedAt: r.last_verified_at,
  sourceUrl: r.source_url,
  hoursSource: r.hours_source ?? null,
  extractedAt: r.extracted_at ?? null,
  confidence: r.extraction_confidence ?? null,
  recentIssueCount: r.recent_issue_count ?? 0,
  recentIssue: r.recent_issue ?? null,
  hours: (r.hours ?? []).map<DayHours>((h) => ({
    weekday: h.weekday,
    open: h.open_min,
    close: h.close_min,
    lastBall: h.last_ball_min
  }))
});

/** Ranges within `radiusKm` of a point. */
export async function rangesNear(p: LatLng, radiusKm: number): Promise<Range[]> {
  if (!supabase) {
    return demoRanges.filter((r) => km(p, r) <= radiusKm);
  }
  const { data, error } = await supabase.rpc('ranges_near', {
    p_lat: p.lat, p_lng: p.lng, p_radius_m: Math.round(radiusKm * 1000)
  });
  if (error) throw error;
  return (data as RangeRow[]).map(fromRow);
}

export async function rangeById(id: string): Promise<Range | null> {
  if (!supabase) return demoRanges.find((r) => r.id === id) ?? null;
  const { data, error } = await supabase.rpc('range_by_id', { p_id: id });
  if (error) throw error;
  const rows = data as RangeRow[];
  return rows.length ? fromRow(rows[0]) : null;
}

export type VerificationAnswer = 'correct' | 'closed' | 'hours_wrong' | 'no_rentals' | 'other';

export async function submitVerification(rangeId: string, answer: VerificationAnswer, note?: string): Promise<void> {
  if (!supabase) return; // demo mode: accept silently
  const { error } = await supabase.from('verifications').insert({ range_id: rangeId, answer, note: note ?? null });
  if (error) throw error;
}
