import { useCallback, useEffect, useState } from 'react';
import type { OriginKind, Place, Trip } from './types';

/** Per-device settings kept in localStorage. Wrapped so a blocked storage never breaks the app. */
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('lb-store', { detail: key }));
  } catch {
    /* storage unavailable — keep in memory only */
  }
}

export function useStored<T>(key: string, fallback: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  useEffect(() => {
    const onChange = (e: Event) => {
      if ((e as CustomEvent).detail === key) setValue(read(key, fallback));
    };
    window.addEventListener('lb-store', onChange);
    return () => window.removeEventListener('lb-store', onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((v: T) => { setValue(v); write(key, v); }, [key]);
  return [value, set];
}

export interface Settings {
  /** "HH:MM" — when you're usually free. */
  freeFrom: string;
  radiusKm: number;
  work: Place | null;
  home: Place | null;
  /** Which origin Nearby searches from. */
  origin: OriginKind;
  /** A hotel or area typed into the main search. */
  searchPlace: Place | null;
  /** Results shown as a list or on the map. */
  view: 'list' | 'map';
  /** Has this device seen the welcome screen? */
  welcomed: boolean;
}

export const defaultSettings: Settings = {
  freeFrom: '17:30',
  radiusKm: 15,
  work: null,
  home: null,
  origin: 'here',
  searchPlace: null,
  view: 'list',
  welcomed: false
};

export function useSettings(): [Settings, (v: Settings) => void] {
  const [s, set] = useStored<Settings>('lb.settings', defaultSettings);
  // Fill in fields added after a device first saved its settings.
  return [{ ...defaultSettings, ...s }, set];
}
export const useTrips = () => useStored<Trip[]>('lb.trips', []);
export const useSaved = () => useStored<string[]>('lb.saved', []);
