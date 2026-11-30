import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Night Pharmacy Finder',
  slug: 'night-pharmacy-finder',
  version: '0.1.0',
  scheme: 'night-pharmacy-finder',
  orientation: 'portrait',
  platforms: ['android', 'ios'],
  plugins: ['expo-router'],
};

export default config;
