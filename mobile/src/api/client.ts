import type {
  ConfirmationStatus, CoverageGeometry, CoverageResponse, HealthResponse, NearestFilter, NearestPharmacy,
  OpenPharmacy, Position, RecentConfirmation, RouteResponse,
} from './types';

export const REQUEST_TIMEOUT_MS = 8000;
export const ROUTE_TIMEOUT_MS = 5000;

const ERROR_MESSAGES = {
  missing_url: "L’adresse du serveur n’est pas configurée. Configurez-la avant de réessayer.",
  invalid_url: "L’adresse du serveur est invalide. Vérifiez la configuration de l’application.",
  network: "Impossible de joindre l’API. Vérifiez la connexion Wi-Fi et l’adresse du serveur.",
  timeout: "Le serveur n’a pas répondu dans les 8 secondes. Réessayez.",
  unavailable: "Le service de recherche est temporairement indisponible. Réessayez dans un instant.",
  http: "La recherche n’a pas pu aboutir. Réessayez.",
  invalid_response: "La réponse du serveur est inattendue. Vérifiez que l’API est à jour.",
  cancelled: 'La recherche a été interrompue.',
  rate_limited: 'Trop de demandes. Patientez avant de réessayer.',
  route_timeout: 'Le service de trajet n’a pas répondu dans les 5 secondes.',
} as const;

export type ApiErrorCode = keyof typeof ERROR_MESSAGES;

export class ApiError extends Error {
  constructor(public readonly code: ApiErrorCode, public readonly status?: number, public readonly retryAfterSeconds?: number) {
    super(ERROR_MESSAGES[code]);
    this.name = 'ApiError';
  }
}

export function asApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError('network');
}

function apiBaseUrl(): string {
  // Expo requires this literal access to inline EXPO_PUBLIC_API_URL in the bundle.
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new ApiError('missing_url');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new ApiError('invalid_url');
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash) {
    throw new ApiError('invalid_url');
  }
  return baseUrl;
}

export function parseRetryAfter(value: string | null, now = Date.now()): number {
  if (value && /^\d+$/.test(value.trim())) {
    const seconds = Number(value);
    if (Number.isSafeInteger(seconds)) return Math.max(1, seconds);
  }
  const date = value && /^[A-Z][a-z]{2}, /.test(value.trim()) ? Date.parse(value) : NaN;
  return Number.isFinite(date) ? Math.max(1, Math.ceil((date - now) / 1000)) : 1;
}

async function requestJson(path: string, signal?: AbortSignal,
  options?: { body: unknown; timeout: number }): Promise<unknown> {
  const baseUrl = apiBaseUrl();
  if (signal?.aborted) throw new ApiError('cancelled');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options?.timeout ?? REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options ? 'POST' : 'GET',
      headers: options ? { Accept: 'application/json', 'Content-Type': 'application/json' } : { Accept: 'application/json' },
      ...(options ? { body: JSON.stringify(options.body), cache: 'no-store' as const } : {}), signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 429) throw new ApiError('rate_limited', 429, parseRetryAfter(response.headers.get('Retry-After')));
      throw new ApiError(response.status === 503 ? 'unavailable' : 'http', response.status);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw new ApiError('cancelled');
    if (timedOut) throw new ApiError(path === '/api/routes/driving' ? 'route_timeout' : 'timeout');
    if (error instanceof SyntaxError) throw new ApiError('invalid_response');
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  const body = await requestJson('/health');
  if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
    throw new ApiError('invalid_response');
  }
  return { status: 'ok' };
}

function isPharmacy(value: unknown): value is NearestPharmacy {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.id) && typeof row.name === 'string' && typeof row.address === 'string'
    && (row.phone === null || typeof row.phone === 'string')
    && typeof row.latitude === 'number' && Number.isFinite(row.latitude) && Math.abs(row.latitude) <= 90
    && typeof row.longitude === 'number' && Number.isFinite(row.longitude) && Math.abs(row.longitude) <= 180
    && typeof row.distance_m === 'number' && Number.isFinite(row.distance_m) && row.distance_m >= 0
    && typeof row.has_active_24h_duty === 'boolean'
    && (row.last_status === null || row.last_status === 'open' || row.last_status === 'closed')
    && (row.last_confirmed_at === null || (typeof row.last_confirmed_at === 'string'
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(row.last_confirmed_at)));
}

export async function getNearest(position: Position, signal?: AbortSignal, filter: NearestFilter = 'open'): Promise<NearestPharmacy[]> {
  const query = new URLSearchParams({
    lat: String(position.latitude), lon: String(position.longitude), filter,
  });
  const body = await requestJson(`/api/pharmacies/nearest?${query.toString()}`, signal);
  if (!Array.isArray(body) || !body.every(isPharmacy)) throw new ApiError('invalid_response');
  return body.slice(0, 3);
}

export async function getDrivingRoute(origin: Position, destination: Position, signal?: AbortSignal): Promise<RouteResponse> {
  const value = await requestJson('/api/routes/driving', signal, {
    body: { origin: { latitude: origin.latitude, longitude: origin.longitude },
      destination: { latitude: destination.latitude, longitude: destination.longitude } }, timeout: ROUTE_TIMEOUT_MS,
  });
  if (!value || typeof value !== 'object') throw new ApiError('invalid_response');
  const row = value as Record<string, unknown>;
  if (row.profile !== 'driving') throw new ApiError('invalid_response');
  if (row.status === 'no_route' && row.distance_m === null && row.duration_s === null && row.geometry === null) {
    return value as RouteResponse;
  }
  const geometry = row.geometry as Record<string, unknown> | null;
  if (row.status !== 'ok' || typeof row.distance_m !== 'number' || !Number.isFinite(row.distance_m) || row.distance_m < 0
    || typeof row.duration_s !== 'number' || !Number.isFinite(row.duration_s) || row.duration_s < 0
    || !geometry || geometry.type !== 'LineString' || !Array.isArray(geometry.coordinates)
    || geometry.coordinates.length < 2 || geometry.coordinates.length > 20000
    || !geometry.coordinates.every(point => Array.isArray(point) && point.length === 2
      && typeof point[0] === 'number' && Number.isFinite(point[0]) && Math.abs(point[0]) <= 180
      && typeof point[1] === 'number' && Number.isFinite(point[1]) && Math.abs(point[1]) <= 90)) {
    throw new ApiError('invalid_response');
  }
  return value as RouteResponse;
}

function isConfirmationStatus(value: unknown): value is ConfirmationStatus {
  return value === 'open' || value === 'closed';
}

function isOpenPharmacy(value: unknown): value is OpenPharmacy {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.id) && typeof row.name === 'string' && typeof row.address === 'string'
    && (row.phone === null || typeof row.phone === 'string')
    && (row.last_status === null || isConfirmationStatus(row.last_status))
    && (row.minutes_ago === null || (typeof row.minutes_ago === 'number'
      && Number.isFinite(row.minutes_ago) && row.minutes_ago >= 0));
}

export async function getOpenNow(signal?: AbortSignal): Promise<OpenPharmacy[]> {
  const body = await requestJson('/open-now', signal);
  if (!Array.isArray(body) || !body.every(isOpenPharmacy)) throw new ApiError('invalid_response');
  return body;
}

function isRecentConfirmation(value: unknown): value is RecentConfirmation {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.id) && typeof row.name === 'string' && isConfirmationStatus(row.status)
    && typeof row.minutes_ago === 'number' && Number.isFinite(row.minutes_ago) && row.minutes_ago >= 0;
}

export async function getRecentConfirmations(limit = 8, signal?: AbortSignal): Promise<RecentConfirmation[]> {
  const query = new URLSearchParams({ limit: String(limit) });
  const body = await requestJson(`/confirmations/recent?${query.toString()}`, signal);
  if (!Array.isArray(body) || !body.every(isRecentConfirmation)) throw new ApiError('invalid_response');
  return body;
}

export async function sendConfirmation(pharmacyId: number, status: ConfirmationStatus,
  signal?: AbortSignal): Promise<{ event_id: string; status: ConfirmationStatus }> {
  const body = await requestJson('/confirmations', signal, {
    body: { pharmacy_id: pharmacyId, status }, timeout: REQUEST_TIMEOUT_MS,
  });
  if (!body || typeof body !== 'object') throw new ApiError('invalid_response');
  const row = body as Record<string, unknown>;
  if (typeof row.event_id !== 'string' || !isConfirmationStatus(row.status)) throw new ApiError('invalid_response');
  return { event_id: row.event_id, status: row.status };
}

function isPosition(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [longitude, latitude] = value;
  return typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    && typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90;
}

function isPolygonCoordinates(value: unknown): value is number[][][] {
  return Array.isArray(value) && value.length > 0
    && value.every((ring) => Array.isArray(ring) && ring.length >= 4 && ring.every(isPosition));
}

function isMultiPolygonCoordinates(value: unknown): value is number[][][][] {
  return Array.isArray(value) && value.length > 0 && value.every(isPolygonCoordinates);
}

function isCoverageGeometry(value: unknown): value is CoverageGeometry {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (row.type === 'Polygon' && isPolygonCoordinates(row.coordinates))
    || (row.type === 'MultiPolygon' && isMultiPolygonCoordinates(row.coordinates));
}

function isCoverageResponse(value: unknown): value is CoverageResponse {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.radius_m === 'number' && Number.isFinite(row.radius_m) && row.radius_m > 0
    && Number.isInteger(row.open_count) && Number(row.open_count) >= 0
    && typeof row.covered_pct === 'number' && Number.isFinite(row.covered_pct)
    && row.covered_pct >= 0 && row.covered_pct <= 100
    && typeof row.uncovered_pct === 'number' && Number.isFinite(row.uncovered_pct)
    && row.uncovered_pct >= 0 && row.uncovered_pct <= 100
    && (row.covered === null || isCoverageGeometry(row.covered))
    && (row.uncovered === null || isCoverageGeometry(row.uncovered))
    && Array.isArray(row.open_pharmacies) && row.open_pharmacies.every((item) => {
      if (!item || typeof item !== 'object') return false;
      const pharmacy = item as Record<string, unknown>;
      return Number.isInteger(pharmacy.id) && typeof pharmacy.name === 'string'
        && typeof pharmacy.lat === 'number' && Number.isFinite(pharmacy.lat) && Math.abs(pharmacy.lat) <= 90
        && typeof pharmacy.lon === 'number' && Number.isFinite(pharmacy.lon) && Math.abs(pharmacy.lon) <= 180;
    });
}

export async function getCoverage(radiusKm = 3, signal?: AbortSignal): Promise<CoverageResponse> {
  const query = new URLSearchParams({ radius_km: String(radiusKm) });
  const body = await requestJson(`/coverage?${query.toString()}`, signal);
  if (!isCoverageResponse(body)) throw new ApiError('invalid_response');
  return body;
}
