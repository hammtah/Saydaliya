import type { Position } from '../api/types';

export const MAP_LOAD_TIMEOUT_MS = 15000;
const MERCATOR_LIMIT = 85.05112878;
const MIN_SPAN = 0.004;
const PAD = 1.4;
const radians = (degrees: number) => degrees * Math.PI / 180;
const degrees = (value: number) => value * 180 / Math.PI;
const wrap = (longitude: number) => ((longitude + 540) % 360) - 180;
const project = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + radians(latitude) / 2));
const unproject = (value: number) => degrees(2 * Math.atan(Math.exp(value)) - Math.PI / 2);

type Region = Position & { latitudeDelta: number; longitudeDelta: number };
export type MapGeometry =
  | { ok: true; origin: Position; pharmacy: Position; region: Region }
  | { ok: false; message: string };

function position(value: unknown): Position | null {
  if (!value || typeof value !== 'object') return null;
  const { latitude, longitude } = value as Record<string, unknown>;
  return typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

/** Bounds in Mercator space, with a minimum span and the shorter longitude arc. */
export function getMapGeometry(from: unknown, to: unknown, width = 320, height = 240): MapGeometry {
  const origin = position(from), pharmacy = position(to);
  if (!origin || !pharmacy) return { ok: false, message: 'Carte indisponible : une position est absente ou invalide.' };
  const longitudeGap = wrap(pharmacy.longitude - origin.longitude);
  if (origin.latitude === pharmacy.latitude && longitudeGap === 0) {
    return { ok: false, message: 'Les deux positions sont identiques. La fiche reste disponible sans carte.' };
  }
  if (Math.abs(origin.latitude) > MERCATOR_LIMIT || Math.abs(pharmacy.latitude) > MERCATOR_LIMIT) {
    return { ok: false, message: 'Ces positions sont trop proches des pôles pour cet aperçu cartographique.' };
  }
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 320;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 240;
  const aspect = Math.max(0.25, Math.min(4, safeWidth / safeHeight));
  const y1 = project(origin.latitude), y2 = project(pharmacy.latitude);
  const centerY = (y1 + y2) / 2;
  let xSpan = radians(Math.max(MIN_SPAN, Math.abs(longitudeGap) * PAD));
  let ySpan = Math.max(radians(MIN_SPAN), Math.abs(y1 - y2) * PAD);
  xSpan = Math.max(xSpan, ySpan * aspect);
  ySpan = Math.max(ySpan, xSpan / aspect);
  const north = unproject(Math.min(Math.PI, centerY + ySpan / 2));
  const south = unproject(Math.max(-Math.PI, centerY - ySpan / 2));
  return {
    ok: true, origin, pharmacy,
    region: {
      latitude: (north + south) / 2,
      longitude: wrap(origin.longitude + longitudeGap / 2),
      latitudeDelta: north - south,
      // Exactly 360 can collapse to equal bounds after native longitude normalization.
      longitudeDelta: Math.min(359.99, degrees(xSpan)),
    },
  };
}

export function getPositionMarker(source: 'current' | 'demo') {
  return source === 'demo'
    ? { title: 'Position de démo', color: '#b45309' }
    : { title: 'Votre position lors de la recherche', color: '#2563eb' };
}

type LoadState = { status: 'loading' | 'ready' | 'error'; attempt: number };
type Clock = { setTimeout(callback: () => void, delay: number): unknown; clearTimeout(handle: unknown): void };
const clock: Clock = {
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Map-only lifecycle: never calls the API/GPS, and ignores events from older attempts. */
export function createMapLoadController(timer: Clock = clock) {
  let state: LoadState = { status: 'loading', attempt: 0 };
  let sequence = 0;
  let timeout: unknown;
  const listeners = new Set<() => void>();
  function clear() {
    if (timeout !== undefined) timer.clearTimeout(timeout);
    timeout = undefined;
  }
  function publish(next: LoadState) { state = next; listeners.forEach(listener => listener()); }
  function fail(attempt: number) {
    if (attempt !== sequence || state.status === 'error') return;
    clear();
    publish({ status: 'error', attempt });
  }
  function retry() {
    clear();
    const attempt = ++sequence;
    publish({ status: 'loading', attempt });
    timeout = timer.setTimeout(() => { if (state.status === 'loading') fail(attempt); }, MAP_LOAD_TIMEOUT_MS);
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    retry, fail,
    accepts: (attempt: number) => attempt === sequence && state.status === 'loading',
    loaded(attempt: number) {
      if (attempt !== sequence || state.status !== 'loading') return;
      clear();
      publish({ status: 'ready', attempt });
    },
    stop() { sequence++; clear(); },
  };
}
