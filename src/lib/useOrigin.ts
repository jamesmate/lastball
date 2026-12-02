import { useEffect, useState } from 'react';
import type { Place } from './types';
import { currentPosition } from './geocode';
import { demoOrigin } from './demoData';
import { usingDemoData } from './api';
import type { Settings } from './store';

export interface OriginState {
  place: Place | null;
  status: 'locating' | 'ready' | 'denied';
}

/** Resolves where Nearby searches from: current location, saved work, or saved home. */
export function useOrigin(settings: Settings): OriginState {
  const [here, setHere] = useState<OriginState>({ place: null, status: 'locating' });

  useEffect(() => {
    const fixed = (settings.origin === 'search' && settings.searchPlace) || (settings.origin === 'work' && settings.work) || (settings.origin === 'home' && settings.home);
    if (fixed) return;
    // Demo venues are all in Dubai, so demo mode pretends you're there.
    if (usingDemoData) {
      setHere({ place: demoOrigin, status: 'ready' });
      return;
    }
    let cancelled = false;
    currentPosition().then((pos) => {
      if (cancelled) return;
      if (pos) setHere({ place: { label: 'Your location', ...pos }, status: 'ready' });
      else if (usingDemoData) setHere({ place: demoOrigin, status: 'ready' });
      else setHere({ place: null, status: 'denied' });
    });
    return () => { cancelled = true; };
  }, [settings.origin, !!settings.work, !!settings.home, !!settings.searchPlace]);

  if (settings.origin === 'search' && settings.searchPlace) return { place: settings.searchPlace, status: 'ready' };
  if (settings.origin === 'work' && settings.work) return { place: settings.work, status: 'ready' };
  if (settings.origin === 'home' && settings.home) return { place: settings.home, status: 'ready' };
  return here;
}
