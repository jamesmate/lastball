/**
 * Step 2 of the data pipeline: read each venue's own website and pull out the
 * fields golfers actually need — hours, last-ball time, prices, rental clubs,
 * floodlights — using a language model for structured extraction:
 * a local Ollama model (free) or Claude via the API. See scripts/lib/llm.ts.
 *
 *   npm run extract                       # ranges never extracted, or older than 30 days
 *   npm run extract -- --dry-run          # print what it would save
 *   npm run extract -- --limit 3          # just the first few (handy for testing)
 *   npm run extract -- --debug            # show pages read and the text sent to the model
 *   npm run extract -- --all              # re-extract everything
 *   npm run extract -- --provider ollama  # or anthropic
 *
 * Only facts stated on the page are saved; unknowns stay null. Each row keeps
 * source_url and extracted_at so the app can show where data came from.
 */
import { db } from './lib/db';
import { checkProvider, extractDetails, maxPageChars, modelLabel } from './lib/llm';
import type { Extracted } from './lib/normalize';
import { htmlToText, linksOn, pageKey, relevantPassages, type Page } from './lib/crawl';

const STALE_DAYS = 30;
const all = process.argv.includes('--all');
const dryRun = process.argv.includes('--dry-run');
const limitArg = process.argv.indexOf('--limit');
const limit = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;

const debug = process.argv.includes('--debug');
const MAX_PAGES = 10;
const UA = 'Mozilla/5.0 (compatible; LastBall/0.1; +range finder reading public opening hours)';

type Fetched = { html: string } | { error: string };

async function fetchPage(url: string): Promise<Fetched> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000)
    });
    if (!res.ok) return { error: `HTTP ${res.status}${res.status === 403 ? ' (blocks automated readers)' : ''}` };
    if (!(res.headers.get('content-type') ?? '').includes('html')) return { error: 'not an HTML page' };
    return { html: await res.text() };
  } catch (e) {
    return { error: (e as Error).name === 'TimeoutError' ? 'timed out' : (e as Error).message };
  }
}

/** Breadth-first over the venue's own site, most range-like links first. */
async function crawl(start: string): Promise<{ pages: Page[]; error?: string }> {
  const pages: Page[] = [];
  const queue: { url: string; score: number; depth: number }[] = [{ url: start, score: 100, depth: 0 }];
  const seen = new Set<string>([pageKey(start)]);
  let firstError: string | undefined;
  while (queue.length && pages.length < MAX_PAGES) {
    queue.sort((a, b) => b.score - a.score);
    const next = queue.shift()!;
    const got = await fetchPage(next.url);
    if ('error' in got) { if (!pages.length) firstError = got.error; continue; }
    const text = htmlToText(got.html);
    pages.push({ url: next.url, text });
    if (debug) console.log(`      read ${next.url} (${text.length} chars, score ${next.score})`);
    if (next.depth >= 2) continue;
    for (const l of linksOn(got.html, next.url, start)) {
      if (seen.has(pageKey(l.url))) continue;
      seen.add(pageKey(l.url));
      queue.push({ url: l.url, score: l.score - next.depth, depth: next.depth + 1 });
    }
  }
  return { pages, error: pages.length ? undefined : firstError };
}

const toMin = (t?: string | null) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);

async function extract(name: string, pages: Page[]): Promise<{ x: Extracted | null; chars: number }> {
  // Send the passages that matter; fall back to the start of the pages if none matched.
  let body = relevantPassages(pages, maxPageChars);
  if (body.length < 200) body = pages.map((p) => `[${p.url}]\n${p.text}`).join('\n\n').slice(0, maxPageChars);
  if (debug) console.log(`      sending ${body.length} chars to the model:\n${body.slice(0, 1500).replace(/^/gm, '      | ')}${body.length > 1500 ? '\n      | …' : ''}`);
  return { x: await extractDetails(name, body), chars: body.length };
}

async function main() {
  const cutoff = new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString();
  let q = db.from('ranges').select('id, name, website, phone, email, address').not('website', 'is', null);
  if (!all) q = q.or(`extracted_at.is.null,extracted_at.lt.${cutoff}`);
  await checkProvider();
  const { data, error } = await q;
  if (error) throw error;
  const ranges = data.slice(0, limit);
  console.log(`${ranges.length} venues to read with ${modelLabel}${dryRun ? ' (dry run)' : ''}.`);

  for (const r of ranges) {
    if (debug) console.log(`  · ${r.name}: ${r.website}`);
    const { pages, error: crawlError } = await crawl(r.website!);
    if (!pages.length) { console.log(`  – ${r.name}: website unreachable (${crawlError ?? 'no pages'})`); continue; }
    const totalChars = pages.reduce((n, p) => n + p.text.length, 0);
    if (totalChars < 500) console.log(`    ${r.name}: site returned almost no text — probably built with JavaScript; needs a browser-based reader`);

    let x: Extracted | null = null;
    let chars = 0;
    try { ({ x, chars } = await extract(r.name, pages)); } catch (e) { console.warn(`  ✗ ${r.name}: ${(e as Error).message}`); continue; }
    if (!x) { console.warn(`  ✗ ${r.name}: no structured output`); continue; }

    const hoursPage = pages.find((p) => relevantPassages([p], 400).length > 0);
    const source = hoursPage?.url ?? r.website!;
    const update = {
      ball_price: x.ball_price ?? null,
      rental_clubs: x.rental_clubs ?? null,
      rental_price: x.rental_price ?? null,
      floodlit: x.floodlit ?? null,
      covered_bays: x.covered_bays ?? null,
      ball_tracking: x.ball_tracking ?? null,
      grass_tees: x.grass_tees ?? null,
      // Contact details only fill gaps; OSM or golfer-entered values win.
      phone: r.phone ? null : x.phone ?? null,
      email: r.email ? null : x.email ?? null,
      address: r.address ? null : x.address ?? null,
      source_url: source,
      extracted_at: new Date().toISOString(),
      extraction_confidence: x.confidence,
      // Only hide a venue when the model is confident it has no range.
      ...(x.has_practice_range === true ? { hidden: false } : x.has_practice_range === false && x.confidence >= 0.7 ? { hidden: true } : {})
    };
    // Keep only stated values so a vague page doesn't wipe good data.
    const stated = Object.fromEntries(Object.entries(update).filter(([, v]) => v !== null));
    const hours = x.confidence >= 0.6
      ? x.hours.map((h) => {
          const open = h.closed ? null : toMin(h.open);
          let close = h.closed ? null : toMin(h.close);
          let last = h.closed ? null : toMin(h.last_ball);
          if (open != null && close != null && close <= open) close += 1440;
          if (open != null && last != null && last <= open) last += 1440;
          return { range_id: r.id, weekday: h.weekday, open_min: open, close_min: close, last_ball_min: last };
        })
      : [];

    const found = [x.ball_price && 'price', x.rental_clubs != null && 'rentals', x.floodlit != null && 'lights'].filter(Boolean).join(', ');
    console.log(`  ✓ ${r.name}: ${hours.length} days of hours${found ? `, ${found}` : ''} · confidence ${x.confidence.toFixed(2)} · read ${pages.length} pages, sent ${chars} chars${'hidden' in stated && stated.hidden ? ' — no range, hiding' : ''}`);
    if (dryRun) { console.dir({ stated, hours }, { depth: 4 }); continue; }

    await db.from('ranges').update(stated).eq('id', r.id);
    if (hours.length) {
      const { error: hErr } = await db.from('range_hours').upsert(hours, { onConflict: 'range_id,weekday' });
      if (hErr) console.warn(`    hours not saved: ${hErr.message}`);
      else await db.from('ranges').update({ hours_source: 'website' }).eq('id', r.id);
    }
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
