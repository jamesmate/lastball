/**
 * Step 1 of the data pipeline: pull golf practice facilities for an area from
 * OpenStreetMap (Overpass API) and upsert them into Supabase.
 *
 *   npm run seed:osm                 # Dubai (default)
 *   npm run seed:osm -- --area hongkong
 *
 * Safe to re-run: rows are keyed on osm_id. Existing hours/facilities that the
 * extractor or golfers filled in are not overwritten with blanks.
 * OSM data © OpenStreetMap contributors, ODbL — keep attribution in the app.
 */
import { db } from './lib/db';
import { parseOpeningHours } from './lib/openingHours';

const AREAS: Record<string, { bbox: [number, number, number, number]; timezone: string }> = {
  // [south, west, north, east]
  dubai: { bbox: [24.75, 54.85, 25.40, 55.65], timezone: 'Asia/Dubai' },
  hongkong: { bbox: [22.15, 113.83, 22.56, 114.41], timezone: 'Asia/Hong_Kong' },
  sotogrande: { bbox: [36.20, -5.45, 36.55, -5.10], timezone: 'Europe/Madrid' },
  richmond: { bbox: [37.35, -77.70, 37.75, -77.25], timezone: 'America/New_York' }
};

const areaArg = process.argv.indexOf('--area');
const areaName = areaArg > -1 ? process.argv[areaArg + 1] : 'dubai';
const area = AREAS[areaName];
if (!area) {
  console.error(`Unknown area "${areaName}". Known: ${Object.keys(AREAS).join(', ')}`);
  process.exit(1);
}

const [s, w, n, e] = area.bbox;
const bbox = `${s},${w},${n},${e}`;
const query = `
[out:json][timeout:60];
(
  nwr["golf"="driving_range"](${bbox});
  nwr["leisure"="sports_centre"]["sport"="golf"](${bbox});
  nwr["leisure"="golf_course"](${bbox});
);
out center tags;`;

interface El {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number; lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

// Public Overpass servers are often busy. Rotate between mirrors and back off
// (5s, 10s, 20s, …) before giving up. Override with --endpoint <url>.
const endpointArg = process.argv.indexOf('--endpoint');
const ENDPOINTS = endpointArg > -1
  ? [process.argv[endpointArg + 1]]
  : [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
      'https://overpass.private.coffee/api/interpreter',
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
    ];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function overpass(q: string, attempts = 8): Promise<{ elements: El[] }> {
  let wait = 5_000;
  let last = '';
  for (let i = 0; i < attempts; i++) {
    const url = ENDPOINTS[i % ENDPOINTS.length];
    const host = new URL(url).hostname;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'LastBall/0.1 (range finder prototype)' },
        body: new URLSearchParams({ data: q }),
        signal: AbortSignal.timeout(90_000)
      });
      if (res.ok) {
        const json = (await res.json()) as { elements?: El[]; remark?: string };
        if (json.elements) return { elements: json.elements };
        last = json.remark ?? 'no elements in response';
      } else {
        last = `HTTP ${res.status}`;
      }
    } catch (e) {
      last = (e as Error).message;
    }
    if (i < attempts - 1) {
      console.log(`  ${host} busy (${last}). Retrying in ${wait / 1000}s on another server…`);
      await sleep(wait);
      wait = Math.min(wait * 2, 60_000);
    }
  }
  throw new Error(`All Overpass servers failed. Last error: ${last}. Try again in a few minutes.`);
}

async function main() {
  console.log(`Querying OpenStreetMap for ${areaName}…`);
  const { elements } = await overpass(query);

  const rows = elements
    .map((el) => {
      const t = el.tags ?? {};
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat == null || lng == null) return null;
      const name = t.name ?? t['name:en'];
      if (!name) return null;
      return {
        osm_id: `${el.type}/${el.id}`,
        name: t['name:en'] ?? name,
        location: `SRID=4326;POINT(${lng} ${lat})`,
        address: [t['addr:street'], t['addr:city']].filter(Boolean).join(', ') || null,
        website: t.website ?? t['contact:website'] ?? null,
        phone: t.phone ?? t['contact:phone'] ?? null,
        email: t.email ?? t['contact:email'] ?? null,
        timezone: area.timezone,
        floodlit: t.lit === 'yes' ? true : t.lit === 'no' ? false : null,
        covered_bays: t.covered === 'yes' ? true : null,
        opening_hours: t.opening_hours ?? null,
        // Plain golf courses are kept but hidden until the extractor confirms a practice range.
        hidden: t.leisure === 'golf_course' && t.golf !== 'driving_range'
      };
    })
    .filter((r): r is NonNullable<typeof r> => !!r);

  console.log(`Found ${rows.length} named facilities (${rows.filter((r) => !r.hidden).length} tagged as ranges).`);

  let written = 0;
  for (const { opening_hours, ...row } of rows) {
    // Don't blank out fields the extractor or golfers already filled,
    // and don't re-hide a course the extractor has confirmed has a range.
    const clean = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));
    const { data: existing } = await db.from('ranges').select('id').eq('osm_id', row.osm_id).maybeSingle();
    const { hidden: _hidden, ...updatable } = clean;
    const { data, error } = existing
      ? await db.from('ranges').update({ ...updatable, updated_at: new Date().toISOString() }).eq('id', existing.id).select('id').single()
      : await db.from('ranges').insert(clean).select('id').single();
    if (error || !data) { console.warn(`  ✗ ${row.name}: ${error?.message}`); continue; }
    written++;

    const hours = parseOpeningHours(opening_hours);
    if (hours) {
      const { count } = await db.from('range_hours').select('*', { count: 'exact', head: true }).eq('range_id', data.id);
      if (!count) {
        await db.from('range_hours').insert(hours.map((h) => ({ range_id: data.id, ...h, last_ball_min: null })));
        await db.from('ranges').update({ hours_source: 'osm' }).eq('id', data.id);
      }
    }
  }
  console.log(`Upserted ${written} rows. Next: npm run extract`);
}

main().catch((err) => { console.error(err); process.exit(1); });
