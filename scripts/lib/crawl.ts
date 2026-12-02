/**
 * Finding the right page on a golf club website, and the right bits of it.
 *
 * Range hours are rarely on the homepage. They sit two clicks deep
 * ("Academy" → "Facilities"), next to restaurant and clubhouse hours that
 * look the same. So we:
 *   1. crawl the site a couple of levels deep, following the most
 *      range-like links first;
 *   2. pull out short passages around range words that also contain times or
 *      prices, rather than sending whole pages. Small local models read a
 *      2,000-character excerpt far better than a 20,000-character page.
 */

export interface Page { url: string; text: string }

const STRONG = /(driving[- ]?range|practice|range|bucket|toptracer|trackman|inrange|floodlit)/i;
const MEDIUM = /(academy|facilit|opening|hours|timings|prices|rates|fees|visitor|plan[- ]your[- ]visit|contact)/i;
const SKIP = /(\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?)$|mailto:|tel:|whatsapp|facebook|instagram|twitter|linkedin|youtube|login|signin|cart|checkout|careers|privacy|cookie|terms|news\/|blog\/|events?\/|weddings?)/i;

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(br|p|div|li|tr|td|th|h\d|section|article|header|footer)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&#8217;/g, "'")
    .replace(/&ndash;|&#8211;/g, '–').replace(/&mdash;|&#8212;/g, '—')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** Higher = more likely to lead to range hours. 0 = don't follow. */
export function scoreLink(href: string, label: string): number {
  const s = `${href} ${label}`;
  if (SKIP.test(href)) return 0;
  let score = 0;
  if (STRONG.test(s)) score += 10;
  if (MEDIUM.test(s)) score += 4;
  return score;
}

/** Same page regardless of trailing slash or www. Used for de-duplication only. */
export const pageKey = (url: string) => url.replace(/^(https?:\/\/)www\./, '$1').replace(/\/$/, '');

export function linksOn(html: string, pageUrl: string, root: string): { url: string; score: number }[] {
  const host = new URL(root).hostname.replace(/^www\./, '');
  const out = new Map<string, { url: string; score: number }>();
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const [, href, labelHtml] = m;
    const score = scoreLink(href, htmlToText(labelHtml));
    if (!score) continue;
    try {
      const u = new URL(href, pageUrl);
      if (u.hostname.replace(/^www\./, '') !== host) continue;
      u.hash = '';
      const url = u.toString();
      const key = pageKey(url);
      const prev = out.get(key);
      if (!prev || score > prev.score) out.set(key, { url, score });
    } catch { /* bad href */ }
  }
  return [...out.values()].sort((a, b) => b.score - a.score);
}

const TIME = /\b(\d{1,2}([:.]\d{2})?\s*(am|pm)\b|\d{1,2}[:.]\d{2}\b|midnight\b|noon\b)/i;
const MONEY = /\b(aed|dhs?|usd|hkd|eur|gbp|krw|zar|\$|€|£)\s?\d|\d+\s?(aed|dhs?|balls)\b/i;

/**
 * Short passages that mention the range AND contain a time or price, with a
 * little context either side. Falls back to any time/price passages if none
 * mention the range explicitly.
 */
export function relevantPassages(pages: Page[], maxChars: number): string {
  const strong: string[] = [];
  const weak: string[] = [];
  const seen = new Set<string>();
  for (const p of pages) {
    const lines = p.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const window = lines.slice(Math.max(0, i - 3), i + 6).join('\n');
      const hasFact = TIME.test(window) || MONEY.test(window);
      if (!hasFact) continue;
      const isRange = STRONG.test(lines[i]) || (STRONG.test(window) && (TIME.test(lines[i]) || MONEY.test(lines[i])));
      const key = window.slice(0, 120);
      if (seen.has(key)) continue;
      seen.add(key);
      const block = `[${p.url}]\n${window}`;
      if (isRange) strong.push(block);
      else if (/\b(opening|hours|timings|prices?|rates)\b/i.test(window)) weak.push(block);
      else continue;
      i += 5; // the next few lines are already in this passage
    }
  }
  const out: string[] = [];
  let used = 0;
  for (const b of [...strong, ...weak]) {
    if (used + b.length > maxChars) break;
    out.push(b);
    used += b.length + 2;
  }
  return out.join('\n\n');
}

/**
 * Bot-protection and error pages that come back as HTTP 200. Their text must
 * never reach the model, and the site should be left alone for this run.
 */
const BLOCK_PAGE = /(captcha|are you a robot|you are a bot|think that you are a bot|request unblock|access denied|attention required|verify you are human|checking your browser|ddos protection|incident id:)/i;

export function isBlockPage(text: string): boolean {
  return BLOCK_PAGE.test(text.slice(0, 3000));
}

/**
 * Minimal robots.txt check for the "*" user agent: we stay off paths the
 * site asks crawlers to avoid. Unreadable robots.txt = allowed.
 */
export function robotsAllows(robotsTxt: string, path: string): boolean {
  let applies = false;
  const disallow: string[] = [];
  const allow: string[] = [];
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^(user-agent|disallow|allow)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const [, key, value] = m;
    if (key.toLowerCase() === 'user-agent') { applies = value.trim() === '*'; continue; }
    if (!applies || !value) continue;
    (key.toLowerCase() === 'disallow' ? disallow : allow).push(value.trim());
  }
  const longest = (rules: string[]) => Math.max(-1, ...rules.filter((r) => path.startsWith(r.replace(/\*$/, ''))).map((r) => r.length));
  return longest(allow) >= longest(disallow);
}
