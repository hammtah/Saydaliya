import { Stack } from 'expo-router';

import { SearchProvider } from '../features/nearest/SearchProvider';

export default function RootLayout() {
  return (
    <SearchProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Night Pharmacy Finder' }} />
        <Stack.Screen name="result" options={{ title: 'Votre résultat' }} />
      </Stack>
    </SearchProvider>
  );
}
