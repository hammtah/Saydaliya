import { useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useNearest } from '../features/nearest/useNearest';
import { LocationSummary } from '../features/nearest/LocationSummary';

export default function HomeScreen() {
  const router = useRouter();
  const { state, search, searchDemo } = useNearest();
  const navigating = useRef(false);
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  useFocusEffect(useCallback(() => { navigating.current = false; }, []));

  function findNearest(source: 'current' | 'demo') {
    if (navigating.current || loading) return;
    navigating.current = true;
    if (!(source === 'demo' ? searchDemo() : search())) {
      navigating.current = false;
      return;
    }
    // navigate reuses an existing result route; never force-push duplicate pages.
    router.navigate('/result');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>UNE PHARMACIE OUVERTE</Text>
        <Text accessibilityRole="header" style={styles.title}>Trouvez la plus proche.</Text>
        <Text style={styles.description}>Recherchez une pharmacie ouverte autour de votre position actuelle.</Text>
        <LocationSummary location={null} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={() => findNearest('current')}
          style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonDimmed]}
        >
          {loading ? <ActivityIndicator color="#ffffff" /> : null}
          <Text style={styles.buttonText}>{loading ? 'Recherche en cours…' : 'Trouver la pharmacie la plus proche'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading }}
          disabled={loading}
          onPress={() => findNearest('demo')}
          style={({ pressed }) => [styles.secondaryButton, (pressed || loading) && styles.buttonDimmed]}
        >
          <Text style={styles.secondaryText}>Utiliser la position de démo</Text>
        </Pressable>
        <Text style={styles.footnote}>Distances à vol d’oiseau · localisation uniquement à votre demande</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f7f6' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, maxWidth: 560, width: '100%', alignSelf: 'center', gap: 20 },
  eyebrow: { color: '#41675c', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '700', color: '#173b35' },
  description: { fontSize: 17, lineHeight: 25, color: '#4c625e' },
  button: { minHeight: 56, borderRadius: 12, backgroundColor: '#176b58', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 8 },
  buttonDimmed: { opacity: 0.65 },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#ffffff', textAlign: 'center' },
  secondaryButton: { minHeight: 52, padding: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#176b58' },
  secondaryText: { fontSize: 16, fontWeight: '600', color: '#176b58', textAlign: 'center' },
  footnote: { fontSize: 13, color: '#4c625e', textAlign: 'center' },
});
