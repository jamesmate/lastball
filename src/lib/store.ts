import { useCallback, useEffect, useState } from 'react';
import type { Place, Trip } from './types';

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
  origin: 'here' | 'work' | 'home';
}

export const defaultSettings: Settings = {
  freeFrom: '17:30',
  radiusKm: 15,
  work: null,
  home: null,
  origin: 'here'
};

export const useSettings = () => useStored<Settings>('lb.settings', defaultSettings);
export const useTrips = () => useStored<Trip[]>('lb.trips', []);
export const useSaved = () => useStored<string[]>('lb.saved', []);
