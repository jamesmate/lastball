import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { OriginKind, Place } from '../lib/types';
import { searchPlaces } from '../lib/geocode';
import type { Settings } from '../lib/store';
import { IconBriefcase, IconClose, IconHome, IconPin, IconSearch } from './Icons';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  near?: { lat: number; lng: number } | null;
}

/**
 * The main search: where should we look from? Here, work, home, or any hotel/area.
 * Work and home chips that aren't set yet go to the Home & work screen.
 */
export function SearchFrom({ settings, onChange, near }: Props) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();

  const onType = (t: string) => {
    setText(t);
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try { setResults(await searchPlaces(t, near ?? undefined)); } catch { setResults([]); }
    }, 300);
  };

  const pick = (p: Place) => {
    onChange({ origin: 'search', searchPlace: p });
    setText('');
    setResults([]);
    setOpen(false);
  };

  const select = (origin: OriginKind) => onChange({ origin });
  const is = (o: OriginKind) => settings.origin === o;

  return (
    <div className="search-card">
      <div className="search-input">
        <span className="muted" aria-hidden="true"><IconSearch /></span>
        <label htmlFor="main-search" className="sr-only">Search from a hotel, area or address</label>
        <input
          id="main-search"
          type="search"
          value={text}
          placeholder="Search from a hotel, area or address"
          autoComplete="off"
          onChange={(e) => onType(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        />
        {text && (
          <button className="icon-btn" style={{ background: 'transparent', width: 36, height: 36 }} aria-label="Clear search" onClick={() => { setText(''); setResults([]); }}>
            <IconClose />
          </button>
        )}
        {open && results.length > 0 && (
          <ul className="suggest" role="listbox" style={{ left: 6, right: 6 }}>
            {results.map((r, i) => (
              <li key={i}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)}>{r.label}</button></li>
            ))}
          </ul>
        )}
      </div>

      <div className="from-row" role="group" aria-label="Search from">
        <button className="from-chip" aria-pressed={is('here')} onClick={() => select('here')}><IconPin /><span>Near me</span></button>
        {settings.work
          ? <button className="from-chip" aria-pressed={is('work')} onClick={() => select('work')}><IconBriefcase /><span>Work</span></button>
          : <Link className="from-chip add" to="/places"><IconBriefcase /><span>Add work</span></Link>}
        {settings.home
          ? <button className="from-chip" aria-pressed={is('home')} onClick={() => select('home')}><IconHome /><span>Home</span></button>
          : <Link className="from-chip add" to="/places"><IconHome /><span>Add home</span></Link>}
        {settings.searchPlace && (
          <button className="from-chip" aria-pressed={is('search')} onClick={() => select('search')} title={settings.searchPlace.label}>
            <IconSearch size={14} /><span>{settings.searchPlace.label.split(',')[0]}</span>
          </button>
        )}
        {(settings.work || settings.home) && (
          <Link className="from-chip" to="/places" style={{ color: 'var(--blue)', borderColor: 'transparent' }}><span>Home &amp; work &rarr;</span></Link>
        )}
      </div>
    </div>
  );
}
