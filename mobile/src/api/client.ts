import type { HealthResponse, NearestPharmacy, Position } from './types';

export const REQUEST_TIMEOUT_MS = 8000;

const ERROR_MESSAGES = {
  missing_url: "L’adresse du serveur n’est pas configurée. Configurez-la avant de réessayer.",
  invalid_url: "L’adresse du serveur est invalide. Vérifiez la configuration de l’application.",
  network: "Impossible de joindre l’API. Vérifiez la connexion Wi-Fi et l’adresse du serveur.",
  timeout: "Le serveur n’a pas répondu dans les 8 secondes. Réessayez.",
  unavailable: "Le service de recherche est temporairement indisponible. Réessayez dans un instant.",
  http: "La recherche n’a pas pu aboutir. Réessayez.",
  invalid_response: "La réponse du serveur est inattendue. Vérifiez que l’API est à jour.",
  cancelled: 'La recherche a été interrompue.',
} as const;

export type ApiErrorCode = keyof typeof ERROR_MESSAGES;

export class ApiError extends Error {
  constructor(public readonly code: ApiErrorCode, public readonly status?: number) {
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

async function requestJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const baseUrl = apiBaseUrl();
  if (signal?.aborted) throw new ApiError('cancelled');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal,
    });
    if (!response.ok) {
      throw new ApiError(response.status === 503 ? 'unavailable' : 'http', response.status);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw new ApiError('cancelled');
    if (timedOut) throw new ApiError('timeout');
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

export async function getNearest(position: Position, signal?: AbortSignal): Promise<NearestPharmacy[]> {
  const query = new URLSearchParams({
    lat: String(position.latitude), lon: String(position.longitude), filter: 'open',
  });
  const body = await requestJson(`/api/pharmacies/nearest?${query.toString()}`, signal);
  if (!Array.isArray(body) || !body.every(isPharmacy)) throw new ApiError('invalid_response');
  return body.slice(0, 3);
}
