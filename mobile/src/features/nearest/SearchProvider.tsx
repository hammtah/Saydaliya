import { createContext, useEffect, useRef, type ReactNode } from 'react';

import { asApiError, getNearest, type ApiError } from '../../api/client';
import type { NearestPharmacy, Position } from '../../api/types';

// Single mobile source of truth; never replaced with the device's real position in b1.
export const DEMO_POSITION: Position = Object.freeze({ latitude: 33.59, longitude: -7.62 });

export type SearchState =
  | { status: 'idle' | 'loading' | 'empty'; results: NearestPharmacy[] }
  | { status: 'success'; results: NearestPharmacy[] }
  | { status: 'error'; results: NearestPharmacy[]; error: ApiError };

/** Small in-memory session, independent of navigation and native components. */
export function createSearchSession(fetchNearest = getNearest) {
  let state: SearchState = { status: 'idle', results: [] };
  let pending: AbortController | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: SearchState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    search(): boolean {
      // Synchronous lock: two taps in the same render cannot start two requests.
      if (pending) return false;
      const controller = new AbortController();
      pending = controller;
      publish({ status: 'loading', results: [] }); // Never show the previous result.
      void Promise.resolve().then(() => fetchNearest(DEMO_POSITION, controller.signal)).then(
        (rows) => {
          if (pending !== controller) return;
          pending = null;
          const results = rows.slice(0, 3);
          publish({ status: results.length ? 'success' : 'empty', results });
        },
        (error: unknown) => {
          if (pending !== controller) return;
          pending = null;
          publish({ status: 'error', results: [], error: asApiError(error) });
        },
      );
      return true;
    },
    dispose() {
      pending?.abort();
      pending = null;
      state = { status: 'idle', results: [] };
      listeners.clear();
    },
  };
}

export const SearchContext = createContext<ReturnType<typeof createSearchSession> | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const sessionRef = useRef<ReturnType<typeof createSearchSession> | null>(null);
  if (!sessionRef.current) sessionRef.current = createSearchSession();
  const session = sessionRef.current;
  useEffect(() => () => session.dispose(), [session]);
  return <SearchContext.Provider value={session}>{children}</SearchContext.Provider>;
}
