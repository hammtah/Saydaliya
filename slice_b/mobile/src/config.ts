import Constants from 'expo-constants';

/**
 * Where the Python API (api/main.py) lives.
 *
 * 1. EXPO_PUBLIC_API_URL from mobile/.env, if you set it.
 * 2. Otherwise, the IP of the computer that serves the app. Expo Go already knows it
 *    (e.g. "192.168.1.20:8081") and the API runs on that same computer, on port 8000.
 * 3. Otherwise localhost (works in an emulator on the same computer, never on a real phone).
 */
function findApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const hostUri = Constants.expoConfig?.hostUri; // "192.168.1.20:8081"
  if (hostUri) return `http://${hostUri.split(':')[0]}:8000`;

  return 'http://localhost:8000';
}

export const API_URL = findApiUrl();

/** How often the screens ask the API for fresh data, in milliseconds. */
export const REFRESH_MS = 5000;

/** Radius of the coverage zones, in km (the brief says 3 km). */
export const COVERAGE_RADIUS_KM = 3;
