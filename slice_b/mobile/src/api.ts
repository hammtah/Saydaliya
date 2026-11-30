import { API_URL } from './config';
import type { ConfirmationStatus, Coverage, OpenPharmacy, Report } from './types';

const TIMEOUT_MS = 8000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Without a timeout, a phone that cannot reach the computer would wait for a very long time.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
    if (!response.ok) {
      // FastAPI sends {"detail": "..."} for its errors.
      let detail = `HTTP ${response.status}`;
      try {
        const body = await response.json();
        if (typeof body.detail === 'string') detail = body.detail;
      } catch {
        // not JSON: keep the HTTP status
      }
      throw new Error(detail);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`no answer from ${API_URL}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Feature 6: pharmacies open now, with their "Confirmed X min ago" data. */
export const getOpenNow = () => request<OpenPharmacy[]>('/open-now');

/** The latest reports, "closed" ones included. */
export const getRecentReports = (limit = 8) =>
  request<Report[]>(`/confirmations/recent?limit=${limit}`);

/** Feature 5: the two buttons. The API queues the report in Kafka (202 Accepted). */
export const sendConfirmation = (pharmacyId: number, status: ConfirmationStatus) =>
  request<{ event_id: string; status: ConfirmationStatus }>('/confirmations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pharmacy_id: pharmacyId, status }),
  });

/** Feature 7: green / amber zones. */
export const getCoverage = (radiusKm: number) => request<Coverage>(`/coverage?radius_km=${radiusKm}`);
