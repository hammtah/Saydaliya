import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PharmacyCard } from '../features/nearest/PharmacyCard';
import { useNearest } from '../features/nearest/useNearest';
import { LocationSummary } from '../features/nearest/LocationSummary';
import { LocationError } from '../hooks/useLocation';
import { PharmacyMap } from '../components/PharmacyMap';
import { RouteDetails } from '../features/nearest/RouteDetails';
import { positionsFromGeoJson } from '../components/mapGeometry';

export default function ResultScreen() {
  const router = useRouter();
  const { state, search, searchDemo, retry, retryRoute, openSettings } = useNearest();
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  const first = state.status === 'success' ? state.results[0] : undefined;
  const routeCoordinates = useMemo(() => state.route.data
    ? positionsFromGeoJson(state.route.data.geometry.coordinates) : undefined, [state.route.data]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <LocationSummary location={state.location} />

        {state.status === 'loading' || state.status === 'locating' ? (
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color="#176b58" />
            <Text style={styles.title}>{state.status === 'locating'
              ? state.phase === 'permission' ? 'Autorisation de localisation…' : 'Localisation en cours…'
              : 'Recherche en cours…'}</Text>
            <Text style={styles.body}>{state.status === 'locating'
              ? state.phase === 'permission' ? 'Répondez à la demande du téléphone pour continuer.'
                : 'Obtention de votre position actuelle, pendant 15 secondes au maximum.'
              : 'Nous recherchons les pharmacies ouvertes les plus proches.'}</Text>
          </View>
        ) : state.status === 'idle' ? (
          <View style={styles.panel}>
            <Text accessibilityRole="header" style={styles.title}>Commencez une recherche</Text>
            <Text style={styles.body}>Aucune recherche n’est gardée en mémoire. Revenez à l’accueil pour commencer.</Text>
          </View>
        ) : state.status === 'error' ? (
          <View style={styles.panel} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Text accessibilityRole="header" style={styles.title}>
              {state.error instanceof LocationError ? 'Localisation indisponible'
                : state.error.code === 'unavailable' ? 'Recherche indisponible' : 'Recherche non aboutie'}
            </Text>
            <Text style={styles.body}>{state.error.message}</Text>
          </View>
        ) : first ? (
          <>
            <PharmacyCard pharmacy={first} route={state.route.data} />
            <RouteDetails route={state.route} onRetry={retryRoute} />
            <PharmacyMap origin={state.origin} pharmacy={first} pharmacyName={first.name} source={state.source}
              routeCoordinates={routeCoordinates} />
          </>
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
            onPress={() => { retry(); }}
            style={({ pressed }) => [styles.button, (pressed || loading) && styles.dimmed]}
          >
            <Text style={styles.buttonText}>{loading ? 'Recherche en cours…' : first ? 'Rechercher à nouveau' : 'Réessayer'}</Text>
          </Pressable>
        )}
        {state.status === 'error' && state.error.code === 'permission_blocked' ? (
          <Pressable accessibilityRole="button" disabled={loading}
            accessibilityState={{ disabled: loading, busy: state.settingsOpening }}
            onPress={() => { void openSettings(); }}
            style={({ pressed }) => [styles.secondaryButton, (pressed || loading) && styles.dimmed]}>
            <Text style={styles.secondaryText}>{state.settingsOpening ? 'Ouverture des réglages…' : 'Ouvrir les réglages'}</Text>
          </Pressable>
        ) : null}
        {state.settingsError ? <Text accessibilityRole="alert" style={styles.body}>{state.settingsError}</Text> : null}
        <Pressable accessibilityRole="button" disabled={loading}
          accessibilityState={{ disabled: loading }}
          onPress={() => { if (state.source === 'demo') search(); else searchDemo(); }}
          style={({ pressed }) => [styles.secondaryButton, (pressed || loading) && styles.dimmed]}>
          <Text style={styles.secondaryText}>{state.source === 'demo' ? 'Utiliser ma position' : 'Utiliser la position de démo'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f7f6' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' },
  panel: { padding: 24, borderRadius: 16, backgroundColor: '#ffffff', gap: 16 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: '#173b35' },
  body: { fontSize: 17, lineHeight: 25, color: '#4c625e' },
  button: { minHeight: 52, padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b58' },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#ffffff', textAlign: 'center' },
  secondaryButton: { minHeight: 52, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#176b58', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '600', color: '#176b58', textAlign: 'center' },
  dimmed: { opacity: 0.65 },
});
