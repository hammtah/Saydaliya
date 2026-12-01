import { createContext, useEffect, useRef, type ReactNode } from 'react';

import { asApiError, getNearest, type ApiError } from '../../api/client';
import type { NearestPharmacy, Position } from '../../api/types';
import { createLocationService, LocationError, useLocation } from '../../hooks/useLocation';

// Used only after an explicit choice of demonstration mode.
export const DEMO_POSITION: Position = Object.freeze({ latitude: 33.59, longitude: -7.62 });

export type SearchLocation =
  | { source: 'current'; accuracy_m: number | null; approximate: boolean }
  | { source: 'demo'; position: Position; accuracy_m: null; approximate: false };

type SearchBase = {
  results: NearestPharmacy[];
  source: 'current' | 'demo';
  location: SearchLocation | null;
  origin: Position | null;
  settingsOpening: boolean;
  settingsError: string | null;
};
export type SearchState = SearchBase & (
  | { status: 'idle' | 'loading' | 'empty' | 'success' }
  | { status: 'locating'; phase: 'permission' | 'position' }
  | { status: 'error'; error: ApiError | LocationError }
);

/** Small in-memory session, independent of navigation and native components. */
export function createSearchSession(fetchNearest = getNearest, locations = createLocationService()) {
  const base = (source: 'current' | 'demo', location: SearchLocation | null = null): SearchBase => ({
    results: [], source, location, origin: null, settingsOpening: false, settingsError: null,
  });
  const demoLocation = (): SearchLocation => ({ source: 'demo', position: DEMO_POSITION, accuracy_m: null, approximate: false });
  let state: SearchState = { ...base('current'), status: 'idle' };
  let pending: AbortController | null = null;
  let settingsPending = false;
  let settingsVersion = 0;
  const listeners = new Set<() => void>();
  const publish = (next: SearchState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  function start(source: 'current' | 'demo'): boolean {
    if (pending || settingsPending) return false;
    const controller = new AbortController();
    pending = controller;
    let location: SearchLocation | null = source === 'demo' ? demoLocation() : null;
    publish(source === 'demo'
      ? { ...base(source, location), status: 'loading' }
      : { ...base(source), status: 'locating', phase: 'permission' });
    void (async () => {
      try {
        let position: Position;
        if (source === 'demo') {
          position = DEMO_POSITION;
        } else {
          const fix = await locations.locate(controller.signal, (phase) => {
            if (pending === controller) publish({ ...base(source), status: 'locating', phase });
          });
          position = fix.position;
          // Quality may be shown on failure; coordinates enter state only on success.
          location = { source: 'current', accuracy_m: fix.accuracy_m, approximate: fix.approximate };
        }
        if (pending !== controller) return;
        publish({ ...base(source, location), status: 'loading' });
        const rows = await fetchNearest(position, controller.signal);
        if (pending !== controller) return;
        pending = null;
        const results = rows.slice(0, 3);
        publish({ ...base(source, location), status: results.length ? 'success' : 'empty', results,
          origin: results.length ? { latitude: position.latitude, longitude: position.longitude } : null });
      } catch (error) {
        if (pending !== controller) return;
        pending = null;
        publish({ ...base(source, location), status: 'error',
          error: error instanceof LocationError ? error : asApiError(error) });
      }
    })();
    return true;
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    search: () => start('current'),
    searchDemo: () => start('demo'),
    retry: () => start(state.source),
    async openSettings(): Promise<boolean> {
      if (pending || settingsPending || state.status !== 'error' || state.error.code !== 'permission_blocked') return false;
      settingsPending = true;
      const version = ++settingsVersion;
      publish({ ...state, settingsOpening: true, settingsError: null });
      let settingsError: string | null = null;
      try { await locations.openSettings(); }
      catch { settingsError = new LocationError('settings_failed').message; }
      if (settingsVersion !== version) return false;
      settingsPending = false;
      publish({ ...state, settingsOpening: false, settingsError });
      return settingsError === null;
    },
    dispose() {
      pending?.abort();
      pending = null;
      settingsVersion += 1;
      settingsPending = false;
      state = { ...base('current'), status: 'idle' };
      listeners.clear();
    },
  };
}

export const SearchContext = createContext<ReturnType<typeof createSearchSession> | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const locations = useLocation();
  const sessionRef = useRef<ReturnType<typeof createSearchSession> | null>(null);
  if (!sessionRef.current) sessionRef.current = createSearchSession(getNearest, locations);
  const session = sessionRef.current;
  useEffect(() => () => session.dispose(), [session]);
  return <SearchContext.Provider value={session}>{children}</SearchContext.Provider>;
}
