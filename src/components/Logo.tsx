/**
 * The GolfNut mark: a dimpled lime ball wearing an ink acorn cap.
 *   full  lime ball, ink cap with hatching, soft shading — splash and marketing
 *   flat  fewer, bigger dimples, no shading — headers and small sizes
 *   line  one colour (currentColor), for lime or ink backgrounds
 */
type Variant = 'full' | 'flat' | 'line';

const CAP = 'M11 51 C11 28 29 16 50 16 C71 16 89 28 89 51 C76 59 24 59 11 51 Z';
const STEM = 'M49 17 C48 10 51 5 57 3';
const HATCH = 'M24 38 L34 46 M40 30 L48 44 M60 30 L52 44 M76 38 L66 46';

/** Offset grid of dimples inside the ball (centre 50,60, radius 33), below the cap rim. */
function dimples(spacing: number, margin: number, minY: number): [number, number][] {
  const out: [number, number][] = [];
  const cx = 50, cy = 60, r = 33;
  for (let row = 0, y = cy - r + 3; y < cy + r; row++, y += spacing * 0.87) {
    for (let x = cx - r + (row % 2 ? spacing / 2 : 0); x < cx + r; x += spacing) {
      if ((x - cx) ** 2 + (y - cy) ** 2 < (r - margin) ** 2 && y > minY) out.push([x, y]);
    }
  }
  return out;
}

const FULL_DOTS = dimples(6.4, 2.8, 50);
const FLAT_DOTS = dimples(9.5, 3.8, 52);
const LINE_DOTS = dimples(7.3, 6, 52);

export function Logo({ variant = 'flat', size = 32, title }: { variant?: Variant; size?: number; title?: string }) {
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const };
  if (variant === 'line') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" {...a11y}>
        <circle cx="50" cy="60" r="31" fill="none" stroke="currentColor" strokeWidth="4.5" />
        {LINE_DOTS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.85" fill="currentColor" />)}
        <path d={CAP} fill="currentColor" />
        <path d={HATCH} stroke="#CBD810" strokeOpacity="0.6" strokeWidth="2.2" strokeLinecap="round" />
        <path d={STEM} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }
  const full = variant === 'full';
  const dots = full ? FULL_DOTS : FLAT_DOTS;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" {...a11y}>
      <circle cx="50" cy="60" r="33" fill="#CBD810" />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={full ? 1.45 : 2.35} fill="#1B1A18" fillOpacity={full ? 0.2 : 0.22} />
      ))}
      {full && <path d="M83 60 A33 33 0 0 1 50 93 A28 28 0 0 0 78 62 Z" fill="#000" fillOpacity="0.10" />}
      <path d={CAP} fill="#1B1A18" />
      {full && <path d={HATCH} stroke="#EEF773" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />}
      <path d={STEM} fill="none" stroke="#1B1A18" strokeWidth={full ? 4.5 : 5} strokeLinecap="round" />
    </svg>
  );
}

/** "Golf" in ink, "Nut" in acorn (lighter acorn on dark backgrounds). */
export function Wordmark({ size = 19, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <span style={{ fontSize: size, fontWeight: 600, letterSpacing: -size * 0.033, color: dark ? 'var(--bg)' : 'var(--ink)' }}>
      Golf<span style={{ color: dark ? 'var(--acorn-light)' : 'var(--acorn)' }}>Nut</span>
    </span>
  );
}
