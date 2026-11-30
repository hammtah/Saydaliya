// What the API sends. Keep in sync with api/ and docs/data-contract.md.

export type ConfirmationStatus = 'open' | 'closed';

/** One item of GET /open-now (a pharmacy open now + the data for its "Confirmed X min ago" label). */
export type OpenPharmacy = {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  /** Latest report of the last 60 minutes, or null if nobody reported. */
  last_status: ConfirmationStatus | null;
  /** Age of that report in whole minutes (computed by the database), or null. */
  minutes_ago: number | null;
};

/** One item of GET /confirmations/recent. */
export type Report = {
  id: number;
  name: string;
  status: ConfirmationStatus;
  minutes_ago: number;
};

export type GeoJsonGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

/** GET /coverage */
export type Coverage = {
  radius_m: number;
  open_count: number;
  covered_pct: number;
  uncovered_pct: number;
  covered: GeoJsonGeometry | null;
  uncovered: GeoJsonGeometry | null;
  open_pharmacies: { id: number; name: string; lat: number; lon: number }[];
};
