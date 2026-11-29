/** Formats HTTP communs, alignés sur docs/api-contract.md. */
export type HealthResponse = { status: 'ok' };

export type Position = Readonly<{ latitude: number; longitude: number }>;

export type NearestPharmacy = {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  distance_m: number;
  has_active_24h_duty: boolean;
  last_status: 'open' | 'closed' | null;
  last_confirmed_at: string | null;
};
