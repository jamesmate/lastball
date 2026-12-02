import { useEffect, useRef, useState } from 'react';
import type { Place } from '../lib/types';
import { searchPlaces } from '../lib/geocode';
import { IconClose } from './Icons';

interface Props {
  label: string;
  placeholder: string;
  glyph: React.ReactNode;
  glyphStyle: React.CSSProperties;
  value: Place | null;
  near?: { lat: number; lng: number };
  onChange: (p: Place | null) => void;
}

/** A place input with address suggestions and a clear button. */
export function PlaceField({ label, placeholder, glyph, glyphStyle, value, near, onChange }: Props) {
  const [text, setText] = useState(value?.label ?? '');
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();
  const id = `pf-${label.toLowerCase()}`;

  useEffect(() => { setText(value?.label ?? ''); }, [value?.label]);

  const onType = (t: string) => {
    setText(t);
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try { setResults(await searchPlaces(t, near)); } catch { setResults([]); }
    }, 300);
  };

  const pick = (p: Place) => {
    onChange(p);
    setText(p.label);
    setOpen(false);
    setResults([]);
  };

  const clear = () => {
    onChange(null);
    setText('');
    setResults([]);
  };

  return (
    <div className="field-row">
      <span className="glyph" style={glyphStyle} aria-hidden="true">{glyph}</span>
      <label htmlFor={id}>
        {label}
        <input
          id={id}
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e) => onType(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        />
      </label>
      {(value || text) && (
        <button className="icon-btn" style={{ background: 'transparent', marginRight: -10 }} onClick={clear} aria-label={`Remove ${label.toLowerCase()}`}>
          <IconClose />
        </button>
      )}
      {open && results.length > 0 && (
        <ul className="suggest" role="listbox">
          {results.map((r, i) => (
            <li key={i}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)}>{r.label}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
