import { useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useNearest } from '../features/nearest/useNearest';

export default function HomeScreen() {
  const router = useRouter();
  const { state, position, search } = useNearest();
  const navigating = useRef(false);
  const loading = state.status === 'loading';
  useFocusEffect(useCallback(() => { navigating.current = false; }, []));

  function findNearest() {
    if (navigating.current || loading) return;
    navigating.current = true;
    if (!search()) {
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
        <Text style={styles.description}>La recherche utilise une position fixe de démonstration.</Text>
        <View style={styles.card}>
          <Text style={styles.positionTitle}>Position de démonstration</Text>
          <View style={styles.coordinates}>
            <View style={styles.coordinate}>
              <Text style={styles.label}>Latitude</Text>
              <Text selectable style={styles.number}>{position.latitude}</Text>
            </View>
            <View style={styles.coordinate}>
              <Text style={styles.label}>Longitude</Text>
              <Text selectable style={styles.number}>{position.longitude}</Text>
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={findNearest}
          style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonDimmed]}
        >
          {loading ? <ActivityIndicator color="#ffffff" /> : null}
          <Text style={styles.buttonText}>{loading ? 'Recherche en cours…' : 'Trouver la pharmacie la plus proche'}</Text>
        </Pressable>
        <Text style={styles.footnote}>Distances à vol d’oiseau · position fixe</Text>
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
  card: { padding: 20, backgroundColor: '#ffffff', borderRadius: 16, gap: 16 },
  positionTitle: { fontSize: 15, fontWeight: '600', color: '#233c37' },
  coordinates: { flexDirection: 'row', gap: 24 },
  coordinate: { flex: 1, gap: 4 },
  label: { fontSize: 13, color: '#4c625e' },
  number: { fontSize: 22, fontWeight: '600', color: '#173b35' },
  button: { minHeight: 56, borderRadius: 12, backgroundColor: '#176b58', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 8 },
  buttonDimmed: { opacity: 0.65 },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#ffffff', textAlign: 'center' },
  footnote: { fontSize: 13, color: '#4c625e', textAlign: 'center' },
});
