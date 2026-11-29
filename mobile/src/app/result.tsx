import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PharmacyCard } from '../features/nearest/PharmacyCard';
import { useNearest } from '../features/nearest/useNearest';

export default function ResultScreen() {
  const router = useRouter();
  const { state, position, search } = useNearest();
  const loading = state.status === 'loading';
  const first = state.status === 'success' ? state.results[0] : undefined;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.position}>Position de démonstration : {position.latitude}, {position.longitude}</Text>

        {loading ? (
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color="#176b58" />
            <Text style={styles.title}>Recherche en cours…</Text>
            <Text style={styles.body}>Nous recherchons les pharmacies ouvertes les plus proches.</Text>
          </View>
        ) : state.status === 'idle' ? (
          <View style={styles.panel}>
            <Text accessibilityRole="header" style={styles.title}>Commencez une recherche</Text>
            <Text style={styles.body}>Aucune recherche n’est gardée en mémoire. Revenez à l’accueil pour commencer.</Text>
          </View>
        ) : state.status === 'error' ? (
          <View style={styles.panel} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Text accessibilityRole="header" style={styles.title}>
              {state.error.code === 'unavailable' ? 'Recherche indisponible' : 'Recherche non aboutie'}
            </Text>
            <Text style={styles.body}>{state.error.message}</Text>
          </View>
        ) : first ? (
          <PharmacyCard pharmacy={first} />
        ) : (
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <Text accessibilityRole="header" style={styles.title}>Aucune pharmacie ouverte trouvée</Text>
            <Text style={styles.body}>Aucun résultat pour cette recherche. Vous pouvez réessayer dans un instant.</Text>
          </View>
        )}

        {state.status === 'idle' ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={styles.button}>
            <Text style={styles.buttonText}>Revenir à l’accueil</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading, busy: loading }}
            disabled={loading}
            onPress={() => { search(); }}
            style={({ pressed }) => [styles.button, (pressed || loading) && styles.dimmed]}
          >
            <Text style={styles.buttonText}>{loading ? 'Recherche en cours…' : first ? 'Rechercher à nouveau' : 'Réessayer'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f7f6' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' },
  position: { fontSize: 13, lineHeight: 20, color: '#4c625e' },
  panel: { padding: 24, borderRadius: 16, backgroundColor: '#ffffff', gap: 16 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: '#173b35' },
  body: { fontSize: 17, lineHeight: 25, color: '#4c625e' },
  button: { minHeight: 52, padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b58' },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#ffffff', textAlign: 'center' },
  dimmed: { opacity: 0.65 },
});
