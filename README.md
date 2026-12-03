# GolfNut

_Formerly "Last Ball"._

Find driving ranges you can still get to after work: near your hotel, office or home. It puts the **last-ball time** first and leaves out ranges that close before you could arrive.

A mobile-first PWA built with React, Vite and TypeScript, backed by Supabase (Postgres + PostGIS).

## Screens

| Route | What it does |
|---|---|
| `/` Nearby | The main search: start from near me, work, home, or any hotel or area. Ranges are ranked by how long you'd get to hit after arriving, shown as a list or on a map with last-ball pins. Ranges with no published hours get their own section instead of being hidden. |
| `/range/:id` | Last ball and closing time, how far to trust the hours, facilities (unknowns shown as "Not listed"), the week's hours with their source, contact details (phone, email, website, address), a mini map, and a "Was it open?" check that golfers fill in. |
| `/trips` | Upcoming work trips, and how many ranges are open late near each base for a chosen finish time. |
| `/places` | Optional work and home addresses, with ranges sorted near work, near home, or on the way (smallest detour). |
| `/saved` | Bookmarked ranges. |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN for phone testing)
```

With no Supabase keys the app runs in **demo mode** on five fictional Dubai ranges (`src/lib/demoData.ts`), so you can click through everything straight away.

```bash
npm test           # logic tests (hours parsing, session windows, ranking, detours)
npm run build      # typecheck + production build with service worker
```

## Connect real data

1. Create a Supabase project, then run `supabase/migrations/0001_init.sql`, `0002_contact_and_trust.sql` and `0003_grants.sql` in the SQL editor, in that order. Together they turn on PostGIS and create the tables, the `ranges_near` / `range_by_id` functions, the RLS policies, and the contact and data-trust fields.
2. `cp .env.example .env` and fill in:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` for the app
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (a `sb_secret_...` key) for the pipeline. These are never sent to the browser.
   - For reading venue websites, either install [Ollama](https://ollama.com) and run `ollama pull qwen2.5:7b` (free, runs on your machine), or set `ANTHROPIC_API_KEY` to use Claude.
3. Seed and enrich:

```bash
npm run seed:osm                  # Dubai driving ranges + golf courses from OpenStreetMap
npm run extract -- --dry-run --limit 3   # preview a few venues first
npm run extract                   # save hours, last ball, prices, rentals, lights
npm run extract -- --provider anthropic  # switch to Claude later
npm run seed:osm -- --area hongkong   # also: sotogrande, richmond
```

### How the data works

- **OpenStreetMap** gives locations, names, websites and sometimes `opening_hours`. Plain golf courses are imported **hidden** until the extractor confirms they have a practice range.
- **The venue's own website** is read by `scripts/extract-details.ts`. It fetches the homepage plus up to 3 linked pages that look relevant (range, practice, hours, prices), then the model (local Ollama or Claude) fills a strict schema, and `scripts/lib/normalize.ts` cleans up its answer (times, days, yes/no values). Only facts stated on the page are saved. Hours are only written when confidence is at least 0.6, and each row keeps `source_url` and `extracted_at`.
- **Golfers** confirm or correct listings from the detail screen. A "correct" answer updates `last_verified_at`.
- Re-running is safe. Rows are keyed on `osm_id`, and blank values never overwrite good ones.

## How uncertain data is handled

Each range's hours get one trust level (`src/lib/trust.ts`), and every screen uses it:

| Level | When | Shown as |
|---|---|---|
| Confirmed | A golfer said "all correct" in the last 60 days | Green "Confirmed" |
| From venue site | Read from the venue's website within 90 days, with extractor confidence of at least 0.75 | Grey "From venue site" |
| Check | Hours come from OpenStreetMap only, are old or low-confidence, or a golfer reported a problem in the last 30 days | Rust "Check hours" / "Reported issue", plus a coral box on the range page saying why |
| Unknown | No hours on file | Listed under "Hours not published" with "Call to check", never counted as open late |

Facilities nobody has stated show as "Not listed", never as "No". On the map, lime pins mean the hours look reliable, white pins mean check first, and `?` means the hours are unknown.

## Known gaps / next steps

- **Drive times are estimates** (straight-line distance × 1.35 at ~40 km/h). Swap `src/lib/geo.ts` for a routing API (OSRM, Mapbox or Google Routes) to get real "on the way" detours.
- **Address search** uses Photon (komoot, OSM-based, free). Move to Mapbox or Google Places before launch.
- **Time zones:** "free from" is treated as the venue's local time, which is right when you're there.
- **Settings and trips** live in `localStorage` per device. Add Supabase Auth to sync them across devices.
- **Attribution:** OSM data is ODbL, so keep "© OpenStreetMap contributors" visible in the app once real data is live.
- **Map tiles** come from CARTO's free basemap, which is fine for a prototype. For production traffic, move to a paid tile plan (MapTiler, Mapbox or Stadia).

## Design

The design tokens are in `src/styles/global.css`: cream canvas `#FEFDFB`, black ink, and lime `#EEF773` / `#CBD810` used only for primary actions and active states, plus pastel blue and coral panels. The font is Inter Tight, standing in for Roobert, with tight negative letter-spacing on headlines.
