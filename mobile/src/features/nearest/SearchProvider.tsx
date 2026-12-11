import { createContext, useEffect, useRef, type ReactNode } from 'react';

import { ApiError, asApiError, getDrivingRoute, getNearest } from '../../api/client';
import type { AcceptedConfirmation, DrivingRoute, NearestFilter, NearestPharmacy, Position } from '../../api/types';
import { createLocationService, LocationError, useLocation } from '../../hooks/useLocation';

// Used only after an explicit choice of demonstration mode.
export const DEMO_POSITION: Position = Object.freeze({ latitude: 33.59, longitude: -7.62 });

export type SearchLocation =
  | { source: 'current'; accuracy_m: number | null; approximate: boolean }
  | { source: 'demo'; position: Position; accuracy_m: null; approximate: false };

export type RouteState = {
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
  data: DrivingRoute | null;
  retryAt: number | null;
  reason: 'no_route' | 'rate_limited' | 'unavailable' | null;
};
const emptyRoute = (): RouteState => ({ status: 'idle', data: null, retryAt: null, reason: null });

type SearchBase = {
  filter: NearestFilter;
  searchId: number;
  selectedId: number | null;
  selectionReadyAt: number;
  reportNotice: string | null;
  refreshing: boolean;
  results: NearestPharmacy[];
  source: 'current' | 'demo';
  location: SearchLocation | null;
  origin: Position | null;
  route: RouteState;
  settingsOpening: boolean;
  settingsError: string | null;
};
export type SearchState = SearchBase & (
  | { status: 'idle' | 'loading' | 'empty' | 'success' }
  | { status: 'locating'; phase: 'permission' | 'position' }
  | { status: 'error'; error: ApiError | LocationError }
);

type Scheduler = { setTimeout(callback: () => void, delay: number): unknown; clearTimeout(handle: unknown): void };
const scheduler: Scheduler = {
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Small in-memory session, independent of navigation and native components. */
export function createSearchSession(fetchNearest = getNearest, locations = createLocationService(),
  fetchRoute = getDrivingRoute, now = Date.now, timer: Scheduler = scheduler) {
  let filter: NearestFilter = 'open';
  let searchId = 0;
  const base = (source: 'current' | 'demo', location: SearchLocation | null = null): SearchBase => ({
    filter, searchId, selectedId: null, selectionReadyAt: 0, reportNotice: null, refreshing: false,
    results: [], source, location, origin: null, route: emptyRoute(), settingsOpening: false, settingsError: null,
  });
  const demoLocation = (): SearchLocation => ({ source: 'demo', position: DEMO_POSITION, accuracy_m: null, approximate: false });
  let state: SearchState = { ...base('current'), status: 'idle' };
  let pending: AbortController | null = null;
  let routePending: AbortController | null = null;
  let routeVersion = 0;
  let settingsPending = false;
  let settingsVersion = 0;
  let refreshTimer: unknown;
  let refreshPending: AbortController | null = null;
  let refreshVersion = 0;
  const locallySkipped = new Set<number>(); // UI exclusion for this search, never an open-now rule.
  const listeners = new Set<() => void>();
  const publish = (next: SearchState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  function cancelRefresh() {
    refreshVersion++;
    if (refreshTimer !== undefined) timer.clearTimeout(refreshTimer);
    refreshTimer = undefined;
    refreshPending?.abort();
    refreshPending = null;
  }
  function cancelRoute() {
    routeVersion++;
    routePending?.abort();
    routePending = null;
  }

  function requestRoute(): boolean {
    if (state.status !== 'success' || !state.origin || routePending || (state.route.retryAt ?? 0) > now()) return false;
    const origin = state.origin, pharmacy = state.results.find(row => row.id === state.selectedId);
    if (!pharmacy) return false;
    const controller = new AbortController(), version = ++routeVersion;
    routePending = controller;
    publish({ ...state, selectionReadyAt: now() + 1000, route: { ...emptyRoute(), status: 'loading' } });
    void (async () => {
      try {
        const result = await fetchRoute(origin, { latitude: pharmacy.latitude, longitude: pharmacy.longitude }, controller.signal);
        if (routePending !== controller || routeVersion !== version) return;
        routePending = null;
        publish({ ...state, route: result.status === 'ok'
          ? { ...emptyRoute(), status: 'ready', data: result }
          : { ...emptyRoute(), status: 'unavailable', reason: 'no_route' } });
      } catch (error) {
        if (routePending !== controller || routeVersion !== version) return;
        routePending = null;
        const limited = error instanceof ApiError && error.code === 'rate_limited';
        publish({ ...state, route: { ...emptyRoute(), status: 'unavailable',
          reason: limited ? 'rate_limited' : 'unavailable',
          retryAt: limited ? now() + Math.max(1, error.retryAfterSeconds ?? 1) * 1000 : null } });
      }
    })();
    return true;
  }

  function routeForNewSelection() {
    if ((state.selectionReadyAt ?? 0) > now()) {
      publish({ ...state, route: { ...emptyRoute(), status: 'unavailable', reason: 'rate_limited', retryAt: state.selectionReadyAt } });
      return;
    }
    requestRoute();
  }

  function scheduleRefresh(attempt = 0, version = refreshVersion) {
    refreshTimer = timer.setTimeout(() => {
      refreshTimer = undefined;
      if (version !== refreshVersion || !state.origin) return;
      const controller = new AbortController();
      refreshPending = controller;
      const origin = state.origin;
      publish({ ...state, refreshing: true });
      void (async () => {
        try {
          const rows = await fetchNearest(origin, controller.signal, filter);
          if (version !== refreshVersion || refreshPending !== controller) return;
          const results = rows.slice(0, 3).filter(row => !locallySkipped.has(row.id));
          const selectedId = results.some(row => row.id === state.selectedId) ? state.selectedId : results[0]?.id ?? null;
          const previous = state.results.find(row => row.id === state.selectedId);
          const selected = results.find(row => row.id === selectedId);
          const changed = selectedId !== state.selectedId || previous?.latitude !== selected?.latitude || previous?.longitude !== selected?.longitude;
          if (changed) cancelRoute();
          publish({ ...state, results, selectedId, status: results.length ? 'success' : 'empty', refreshing: false,
            reportNotice: attempt === 2 ? (locallySkipped.size ? 'Résultats relus. La pharmacie signalée reste écartée pour cette recherche.' : 'Résultats actualisés après votre signalement.') : state.reportNotice,
            route: changed ? emptyRoute() : state.route });
          if (changed && selectedId !== null) routeForNewSelection();
        } catch {
          if (version !== refreshVersion || refreshPending !== controller) return;
          publish({ ...state, refreshing: false, reportNotice: 'Signalement transmis. Actualisation indisponible ; vous pouvez rechercher à nouveau.' });
        } finally {
          if (version === refreshVersion && refreshPending === controller) {
            refreshPending = null;
            if (attempt < 2) scheduleRefresh(attempt + 1, version);
          }
        }
      })();
    }, [800, 1600, 3200][attempt]);
  }

  function start(source: 'current' | 'demo'): boolean {
    if (pending || settingsPending) return false;
    cancelRefresh();
    cancelRoute();
    locallySkipped.clear();
    searchId++;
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
        const rows = await fetchNearest(position, controller.signal, filter);
        if (pending !== controller) return;
        pending = null;
        const results = rows.slice(0, 3);
        publish({ ...base(source, location), status: results.length ? 'success' : 'empty', results, selectedId: results[0]?.id ?? null,
          origin: results.length ? { latitude: position.latitude, longitude: position.longitude } : null });
        // Exactly one automatic route for the displayed pharmacy; never await it to show the search.
        if (results.length) requestRoute();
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
    setFilter(next: NearestFilter) {
      if (pending || settingsPending || !['open', '24h'].includes(next)) return false;
      if (filter === next) return true;
      filter = next;
      cancelRefresh();
      cancelRoute();
      locallySkipped.clear();
      publish({ ...base(state.source), status: 'idle' });
      return true;
    },
    searchDemo: () => start('demo'),
    retry: () => start(state.source),
    retryRoute: () => state.route.status === 'unavailable' && requestRoute(),
    selectPharmacy(id: number) {
      if (state.status !== 'success' || pending || routePending || state.refreshing
          || now() < Math.max(state.selectionReadyAt, state.route.retryAt ?? 0) || id === state.selectedId || !state.results.some(row => row.id === id)) return false;
      cancelRoute();
      publish({ ...state, selectedId: id, route: emptyRoute() });
      requestRoute();
      return true;
    },
    acceptedConfirmation(report: AcceptedConfirmation) {
      if (!state.origin || !state.results.some(row => row.id === report.pharmacy_id)) return;
      cancelRefresh();
      if (report.status === 'closed') {
        locallySkipped.add(report.pharmacy_id);
        const results = state.results.filter(row => row.id !== report.pharmacy_id);
        const changed = state.selectedId === report.pharmacy_id;
        if (changed) cancelRoute();
        publish({ ...state, results, selectedId: changed ? results[0]?.id ?? null : state.selectedId,
          selectionReadyAt: Math.max(state.selectionReadyAt, state.route.retryAt ?? 0),
          status: results.length ? 'success' : 'empty', refreshing: false,
          route: changed ? emptyRoute() : state.route,
          reportNotice: 'Signalement transmis, traitement en cours. Pharmacie écartée de cette recherche.' });
        if (changed && results.length) routeForNewSelection();
      } else {
        publish({ ...state, refreshing: false, reportNotice: 'Signalement transmis. Les résultats seront relus après traitement.' });
      }
      scheduleRefresh();
    },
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
      cancelRefresh();
      cancelRoute();
      locallySkipped.clear();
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
